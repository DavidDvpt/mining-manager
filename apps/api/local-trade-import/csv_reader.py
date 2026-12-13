"""Read and validate trade rows from a local CSV file."""

from __future__ import annotations

import csv
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field, ValidationError, field_validator

# Replace the values with the exact CSV headers, keeping the keys unchanged.
# Use None for an optional column that does not exist in this file.
BUY_COLUMN_MAPPING = {
    "user_id": "user_id",
    "item_id": "item_id",
    "lot_id": "lot_id",
    "quantity": "quantity",
    "started_at": "started_at",
    "ended_at": "ended_at",
    "ttc": "ttc",
    "type_detail": "type_detail",
    "fee": "fee",
    "tt": "tt",  # Required for non-stackable items, calculated for stackable ones.
}

SELL_COLUMN_MAPPING = {
    "user_id": "user_id",
    "item_id": "item_id",
    "quantity": "quantity",
    "started_at": "started_at",
    "ended_at": "ended_at",
    "ttc": "ttc",
    "fee": "fee",
    "tt": "tt",
    "status": "status",
}

Money = Annotated[Decimal, Field(ge=0, max_digits=20, decimal_places=5)]
TradeSide = Literal["buy", "sell"]


class ImportErrorDetail(Exception):
    """Report a CSV, environment, or business error to the console."""


class TradeRow(BaseModel):
    """Validate the owner and item UUIDs, amounts, and quantity before connecting."""

    user_id: UUID
    item_id: UUID
    quantity: int = Field(ge=1, le=2_147_483_647)
    started_at: AwareDatetime
    ended_at: AwareDatetime | None = None

    @field_validator("started_at", "ended_at", mode="before")
    @classmethod
    def parse_timestamp(cls, value: object) -> object:
        """Parse ISO timestamps while preserving their explicit timezone."""

        if value in (None, "") or not isinstance(value, str):
            return value

        try:
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return value

    ttc: Money
    fee: Money | None = None


class BuyRow(TradeRow):
    """An acquisition whose TT may be calculated from the catalogue."""

    lot_id: UUID
    type_detail: str = Field(min_length=1)
    tt: Money | None = None


class SellRow(TradeRow):
    """A sale with explicit totals and the source transaction status."""

    tt: Money
    status: Literal["RUNNING", "SOLDED", "RETURNED", "CANCELLED"]


def read_trade_rows(
    csv_path: Path,
    side: TradeSide,
    delimiter: str,
    decimal_separator: str,
) -> list[tuple[int, BuyRow | SellRow]]:
    """Read, map, and validate CSV records, preserving each source line number."""

    mapping = BUY_COLUMN_MAPPING if side == "buy" else SELL_COLUMN_MAPPING
    model = BuyRow if side == "buy" else SellRow
    required = {
        name for name, field in model.model_fields.items() if field.is_required()
    }
    unmapped = sorted(field for field in required if not mapping.get(field))
    if unmapped:
        raise ImportErrorDetail(f"Champs requis sans colonne : {', '.join(unmapped)}")

    columns = [column for column in mapping.values() if column is not None]
    if len(set(columns)) != len(columns):
        raise ImportErrorDetail("Le mapping doit utiliser une colonne distincte par champ.")

    rows: list[tuple[int, BuyRow | SellRow]] = []
    errors: list[str] = []
    with csv_path.open(encoding="utf-8-sig", newline="") as source:
        reader = csv.reader(source, delimiter=delimiter, strict=True)
        try:
            headers = next(reader, [])
            if not headers or len(set(headers)) != len(headers):
                raise ImportErrorDetail("En-tête CSV absent ou contenant des doublons.")
            if "type" not in headers:
                raise ImportErrorDetail("Colonne absente du CSV : type.")

            missing = sorted(set(columns) - set(headers))
            if missing:
                raise ImportErrorDetail(f"Colonnes absentes du CSV : {', '.join(missing)}")

            indexes = {
                field: headers.index(column)
                for field, column in mapping.items()
                if column is not None
            }
            type_index = headers.index("type")
            expected_type = side.upper()

            while True:
                line = reader.line_num + 1
                values = next(reader, None)
                if values is None:
                    break
                if not values:
                    continue
                if len(values) != len(headers):
                    if (
                        len(values) > type_index
                        and values[type_index].strip().upper() != expected_type
                    ):
                        continue
                    errors.append(f"Ligne {line} : nombre de colonnes différent de l'en-tête.")
                    continue
                if values[type_index].strip().upper() != expected_type:
                    continue

                payload: dict[str, str | None] = {}
                for field, index in indexes.items():
                    value = values[index].strip()
                    if field in {"tt", "ttc", "fee"}:
                        value = normalize_money(value, decimal_separator)
                    payload[field] = value if field in required else value or None
                try:
                    rows.append((line, model.model_validate(payload)))
                except ValidationError as exc:
                    errors.extend(
                        f"Ligne {line}, {error['loc'][0]} : {error['msg']}"
                        for error in exc.errors()
                    )
        except csv.Error as exc:
            raise ImportErrorDetail(
                f"Ligne {reader.line_num} : CSV invalide ({exc})."
            ) from exc

    if errors:
        raise ImportErrorDetail("\n".join(errors))
    if not rows:
        raise ImportErrorDetail(f"Le CSV ne contient aucune transaction {expected_type}.")
    return rows


def normalize_money(value: str, decimal_separator: str) -> str:
    """Remove redundant decimal zeroes and retain at most five stored decimals."""

    normalized = value.replace(decimal_separator, ".")
    if "." not in normalized:
        return normalized

    whole, fractional = normalized.split(".", maxsplit=1)
    fractional = fractional.rstrip("0")
    if len(fractional) > 5 and not any(character != "0" for character in fractional[5:]):
        fractional = fractional[:5]
    return f"{whole}.{fractional}" if fractional else whole

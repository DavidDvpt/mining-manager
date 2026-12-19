"""Import one local CSV of completed BUY or SELL transactions."""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from functools import partial
from pathlib import Path
from typing import TYPE_CHECKING, Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field, ValidationError, field_validator
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError, DBAPIError, SQLAlchemyError

from csv_reader import CsvReadError, read_csv_rows

if TYPE_CHECKING:
    from api.db.models import SessionTransactionTypeDetail
    from api.services import ItemService, LotService, SessionTransactionService
    from api.services.auth_service import AuthService


Money = Annotated[Decimal, Field(ge=0, max_digits=20, decimal_places=5)]
TradeSide = Literal["buy", "sell"]


def normalize_trade_type(value: str) -> str:
    """Normalize type values the same way regardless of source casing or spaces."""

    return value.strip().upper()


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
    "tt": "tt",
}

SELL_COLUMN_MAPPING = {
    "transaction_id": "transaction_id",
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


class ImportErrorDetail(Exception):
    """Report a CSV, environment, or business error to the console."""


class TradeRow(BaseModel):
    """Validate common owner, item, amount, and timestamp fields."""

    user_id: UUID
    item_id: UUID
    quantity: int = Field(ge=1, le=2_147_483_647)
    started_at: AwareDatetime
    ended_at: AwareDatetime | None = None
    ttc: Money
    fee: Money | None = None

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


class BuyRow(TradeRow):
    """An acquisition whose TT may be calculated from the catalogue."""

    lot_id: UUID
    type_detail: str = Field(min_length=1)
    tt: Money | None = None


class SellRow(TradeRow):
    """A sale with explicit totals and the source transaction status."""

    transaction_id: UUID
    tt: Money
    status: Literal["RUNNING", "SOLDED", "RETURNED", "CANCELLED"]


def aggregate_sell_rows(
    rows: list[tuple[int, BuyRow | SellRow]],
) -> list[tuple[int, BuyRow | SellRow]]:
    """Keep one validated CSV row for each source sale transaction."""

    transaction_fields = (
        "user_id",
        "item_id",
        "started_at",
        "ended_at",
        "tt",
        "fee",
        "ttc",
        "status",
    )
    grouped_rows: dict[UUID, tuple[int, SellRow, list[int]]] = {}

    for line, row in rows:
        if not isinstance(row, SellRow):
            raise RuntimeError("L’agrégation des ventes a reçu une ligne d’achat.")

        group = grouped_rows.get(row.transaction_id)
        if group is None:
            grouped_rows[row.transaction_id] = (line, row, [line])
            continue

        first_line, first_row, source_lines = group
        conflicting_fields = [
            field
            for field in transaction_fields
            if getattr(row, field) != getattr(first_row, field)
        ]
        if conflicting_fields:
            lines = ", ".join(str(source_line) for source_line in [*source_lines, line])
            fields = ", ".join(conflicting_fields)
            raise ImportErrorDetail(
                f"Lignes {lines} : transaction_id {row.transaction_id} "
                f"incohérent pour {fields}."
            )

        grouped_rows[row.transaction_id] = (
            first_line,
            first_row,
            [*source_lines, line],
        )

    return [(line, row) for line, row, _source_lines in grouped_rows.values()]


def calculate_sell_quantity(row: SellRow, unit_tt: Decimal) -> SellRow:
    """Derive a stackable sale quantity from transaction TT and catalogue unit TT."""

    if not unit_tt.is_finite() or unit_tt <= 0:
        raise ImportErrorDetail(
            f"Valeur TT unitaire catalogue invalide pour l’article {row.item_id}."
        )

    quantity, remainder = divmod(row.tt, unit_tt)
    if remainder != 0 or quantity < 1:
        raise ImportErrorDetail(
            f"Le TT {row.tt} ne permet pas de calculer une quantité entière pour "
            f"l’article {row.item_id} (TT unitaire : {unit_tt})."
        )

    try:
        return SellRow.model_validate(
            {**row.model_dump(), "quantity": int(quantity)}
        )
    except ValidationError:
        raise ImportErrorDetail(
            f"Quantité calculée invalide pour l’article {row.item_id}."
        ) from None


def read_trade_rows(
    csv_path: Path,
    side: TradeSide,
    delimiter: str,
    decimal_separator: str,
) -> list[tuple[int, BuyRow | SellRow]]:
    """Configure the generic CSV reader for this source's BUY or SELL rows."""

    mapping = BUY_COLUMN_MAPPING if side == "buy" else SELL_COLUMN_MAPPING
    model = BuyRow if side == "buy" else SellRow
    money_parser = partial(normalize_money, decimal_separator=decimal_separator)

    try:
        return read_csv_rows(
            csv_path=csv_path,
            model=model,
            column_mapping=mapping,
            delimiter=delimiter,
            filter_column="type",
            filter_value=side.upper(),
            filter_normalizer=normalize_trade_type,
            field_parsers={
                "tt": money_parser,
                "ttc": money_parser,
                "fee": money_parser,
            },
        )
    except CsvReadError as exc:
        raise ImportErrorDetail(str(exc)) from exc


@dataclass(frozen=True)
class PreparedTrade:
    """A validated CSV row with catalogue stackability and applicable BUY details."""

    line: int
    row: BuyRow | SellRow
    stackable: bool
    kind: str | None = None
    type_detail: SessionTransactionTypeDetail | None = None


def validate_database_target() -> None:
    """Require development mode and the Compose dev URL from the host or API container."""

    database_url = os.environ.get("DATABASE_URL")
    if os.environ.get("APP_ENV") != "development" or not database_url:
        raise ImportErrorDetail("Définis APP_ENV=development et DATABASE_URL explicitement.")
    try:
        url = make_url(database_url)
    except (ArgumentError, ValueError):
        raise ImportErrorDetail("DATABASE_URL est invalide.") from None
    valid_address = (url.host == "127.0.0.1" and url.port is not None) or (
        url.host == "postgres" and url.port == 5432
    )
    if (
        url.drivername != "postgresql+asyncpg"
        or not valid_address
        or url.username != "mining_manager"
        or url.password != "mining_manager"
        or url.database != "mining_manager"
        or url.query
    ):
        raise ImportErrorDetail("DATABASE_URL doit désigner le PostgreSQL Docker de développement.")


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


async def prepare_rows(
    auth_service: AuthService,
    item_service: ItemService,
    rows: list[tuple[int, BuyRow | SellRow]],
) -> list[PreparedTrade]:
    """Check owners, catalogue items, and transaction-specific fields before writing."""

    from api.db.models import LotKind, SessionTransactionTypeDetail

    prepared = []
    errors = []
    known_users: dict[UUID, bool] = {}
    for line, row in rows:
        try:
            if row.user_id not in known_users:
                known_users[row.user_id] = await auth_service.me(row.user_id) is not None
            if not known_users[row.user_id]:
                raise ImportErrorDetail(f"Utilisateur introuvable : {row.user_id}.")

            stackable = await item_service.is_item_stackable(item_id=row.item_id)
            if stackable is None:
                raise ImportErrorDetail(f"Article introuvable dans le catalogue : {row.item_id}.")
            if isinstance(row, BuyRow):
                try:
                    type_detail = SessionTransactionTypeDetail(row.type_detail.upper())
                except ValueError:
                    choices = ", ".join(member.value for member in SessionTransactionTypeDetail)
                    raise ImportErrorDetail(f"type_detail doit valoir {choices}.") from None
                if not stackable and row.tt is None:
                    raise ImportErrorDetail("tt est obligatoire pour un achat non empilable.")
                if not stackable and row.quantity != 1:
                    raise ImportErrorDetail(
                        "Un achat non empilable doit porter sur une seule unité pour son lot_id."
                    )
                if stackable:
                    is_material = await item_service.is_item_material(item_id=row.item_id)
                    kind = LotKind.MATERIAL if is_material else LotKind.ENHANCER
                else:
                    kind = LotKind.TOOL
                prepared.append(PreparedTrade(line, row, stackable, kind.value, type_detail))
            else:
                if stackable:
                    item = await item_service.get_item_with_economy(item_id=row.item_id)
                    if item is None or item.economy is None or item.economy.tt is None:
                        raise ImportErrorDetail(
                            f"Valeur TT unitaire catalogue absente pour l’article {row.item_id}."
                        )
                    row = calculate_sell_quantity(row, item.economy.tt)
                elif row.quantity != 1:
                    raise ImportErrorDetail(
                        "Une vente non empilable doit porter sur une seule unité."
                    )

                prepared.append(PreparedTrade(line, row, stackable))
        except ImportErrorDetail as exc:
            errors.append(f"Ligne {line} : {exc}")
    if errors:
        raise ImportErrorDetail("\n".join(errors))
    return prepared


async def import_row(
    transaction_service: SessionTransactionService,
    lot_service: LotService,
    trade: PreparedTrade,
) -> None:
    """Create a validated purchase or settled sale for the row's owner."""

    from api.db.models import SessionTransactionStatus

    row = trade.row
    if isinstance(row, BuyRow):
        if trade.kind is None or trade.type_detail is None:
            raise RuntimeError("Les détails de l'achat n'ont pas été préparés.")
        if trade.stackable:
            await transaction_service.create_buy_stackable(
                user_id=row.user_id,
                item_id=row.item_id,
                quantity=row.quantity,
                kind=trade.kind,
                type_detail=trade.type_detail,
                lot_id=row.lot_id,
                fee=row.fee,
                ttc=row.ttc,
                started_at=row.started_at,
                ended_at=row.ended_at,
            )
        else:
            assert row.tt is not None
            await transaction_service.create_buy_unstackable(
                user_id=row.user_id,
                item_id=row.item_id,
                purchase_quantity=row.quantity,
                kind=trade.kind,
                type_detail=trade.type_detail,
                lot_id=row.lot_id,
                tt=row.tt,
                fee=row.fee,
                ttc=row.ttc,
                started_at=row.started_at,
                ended_at=row.ended_at,
            )
    elif trade.stackable:
        transaction = await transaction_service.create_sell_stackable(
            user_id=row.user_id,
            item_id=row.item_id,
            quantity=row.quantity,
            tt=row.tt,
            fee=row.fee,
            ttc=row.ttc,
            started_at=row.started_at,
            ended_at=row.ended_at,
        )
        status = SessionTransactionStatus(row.status)
        if status is not SessionTransactionStatus.RUNNING:
            await transaction_service.patch_status(
                user_id=row.user_id,
                session_id=transaction.id,
                status=status,
            )
    else:
        lots = await lot_service.get_unstackable_lots_for_item(
            user_id=row.user_id, item_id=row.item_id
        )
        if not lots:
            raise ImportErrorDetail("Aucun lot non empilable disponible pour cet article.")
        transaction = await transaction_service.create_sell_unstackable(
            user_id=row.user_id,
            lot_id=lots[0].id,
            tt=row.tt,
            fee=row.fee,
            ttc=row.ttc,
            started_at=row.started_at,
            ended_at=row.ended_at,
        )
        status = SessionTransactionStatus(row.status)
        if status is not SessionTransactionStatus.RUNNING:
            await transaction_service.patch_status(
                user_id=row.user_id,
                session_id=transaction.id,
                status=status,
            )


async def import_rows(rows: list[tuple[int, BuyRow | SellRow]]) -> None:
    """Verify the database marker and commit all trades in one transaction on success."""

    from api.core.exceptions import AppError
    from api.db.session import engine, session_factory
    from api.services import get_lot_service, get_session_transaction_service
    from api.services.auth_service import get_auth_service
    from api.services.item_service import get_item_service

    try:
        async with session_factory.begin() as session:
            environment = await session.scalar(
                text("SELECT current_setting('mining_manager.environment', true)")
            )
            if environment != "development":
                raise ImportErrorDetail("Marqueur PostgreSQL de développement absent.")
            prepared = await prepare_rows(
                get_auth_service(session), get_item_service(session), rows
            )
            transaction_service = get_session_transaction_service(session)
            lot_service = get_lot_service(session)
            for trade in prepared:
                try:
                    await import_row(transaction_service, lot_service, trade)
                except (AppError, ImportErrorDetail) as exc:
                    raise ImportErrorDetail(f"Ligne {trade.line} : {exc}") from exc
                except DBAPIError as exc:
                    code = getattr(exc.orig, "sqlstate", None) or type(exc.orig).__name__
                    raise ImportErrorDetail(
                        f"Ligne {trade.line} : erreur PostgreSQL ({code})."
                    ) from exc
    finally:
        await engine.dispose()


def main() -> int:
    """Parse console arguments and return a nonzero exit code on import failure."""

    parser = argparse.ArgumentParser(description=__doc__)
    side_group = parser.add_mutually_exclusive_group(required=True)
    side_group.add_argument(
        "--buy", action="store_true", help="Importer les lignes BUY"
    )
    side_group.add_argument(
        "--sell", action="store_true", help="Importer les lignes SELL"
    )
    parser.add_argument("csv", type=Path)
    parser.add_argument("--delimiter", choices=[",", ";", "\t"], default=",")
    parser.add_argument("--decimal-separator", choices=[".", ","], default=".")
    args = parser.parse_args()

    try:
        validate_database_target()
        side = "buy" if args.buy else "sell"
        rows = read_trade_rows(args.csv, side, args.delimiter, args.decimal_separator)
        if side == "sell":
            rows = aggregate_sell_rows(rows)
        asyncio.run(import_rows(rows))
    except ImportErrorDetail as exc:
        print(f"Import annulé : {exc}", file=sys.stderr)
        return 1
    except (OSError, UnicodeError) as exc:
        print(f"Import annulé : {exc}", file=sys.stderr)
        return 1
    except ValidationError as exc:
        fields = ", ".join(str(error["loc"][0]) for error in exc.errors())
        print(f"Import annulé : configuration API invalide ({fields}).", file=sys.stderr)
        return 1
    except SQLAlchemyError as exc:
        code = getattr(getattr(exc, "orig", None), "sqlstate", None) or type(exc).__name__
        print(f"Import annulé : erreur PostgreSQL ({code}).", file=sys.stderr)
        return 1

    print(f"{len(rows)} transaction(s) CSV importée(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())

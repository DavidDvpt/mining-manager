"""Import completed mining sessions from a local CSV into development PostgreSQL."""

from __future__ import annotations

import argparse
import asyncio
import re
import sys
from dataclasses import dataclass, field, replace
from datetime import datetime
from decimal import Decimal
from pathlib import Path
from uuid import UUID

from csv_reader import CsvReadError, read_csv_rows
from import_trades import ImportErrorDetail, validate_database_target
from pydantic import AwareDatetime, BaseModel, Field, ValidationError, field_validator
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, SQLAlchemyError

from api.core.exceptions import AppError
from api.db.models import SessionLineType, SessionMiningSearchType
from api.services.session_line_service import HistoricalMiningLine

MAX_QUANTITY = 2_147_483_647


class MiningSessionData(BaseModel):
    """Metadata shared by all CSV lines of the same mining session."""

    session_id: UUID
    user_id: UUID
    started_at: AwareDatetime
    ended_at: AwareDatetime
    clic: int = Field(gt=0, le=MAX_QUANTITY)
    session_zone_id: UUID | None = None
    search_type: SessionMiningSearchType
    probe_cost_tt: Decimal = Field(ge=0, max_digits=10, decimal_places=5)

    @field_validator("started_at", "ended_at", mode="before")
    @classmethod
    def parse_timestamp(cls, value: str | datetime) -> datetime:
        if isinstance(value, str):
            return datetime.fromisoformat(re.sub(r"\s+(?=[+-]\d{2})", "", value))
        return value

    @field_validator("search_type", mode="before")
    @classmethod
    def normalize_search_type(cls, value: str) -> str:
        # Legacy exports put ore before enmatter in combined searches.
        return {"OE": "EO", "OET": "EOT"}.get(value, value)


class MiningRow(MiningSessionData):
    """One historical consumption or production."""

    session_line_id: UUID
    item_id: UUID
    lot_id: str | None = None
    type: SessionLineType
    quantity: int = Field(ge=0, le=MAX_QUANTITY)
    session_line_decay: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=5
    )


@dataclass
class PreparedSession:
    metadata: MiningSessionData
    first_source_line: int
    consumed: list[HistoricalMiningLine] = field(default_factory=list)
    produced: dict[UUID, HistoricalMiningLine] = field(default_factory=dict)


def prepare_sessions(csv_path: Path) -> list[PreparedSession]:
    """Group CSV lines by session and merge production quantities by item UUID."""
    rows = read_csv_rows(
        csv_path=csv_path,
        model=MiningRow,
        column_mapping={name: name for name in MiningRow.model_fields},
    )
    sessions: dict[UUID, PreparedSession] = {}
    seen_line_ids: set[UUID] = set()

    for line_number, row in rows:
        metadata = MiningSessionData.model_validate(row.model_dump())
        if row.session_line_id in seen_line_ids:
            raise ImportErrorDetail(
                f"Ligne {line_number} : session_line_id déjà présent dans le CSV."
            )
        seen_line_ids.add(row.session_line_id)

        session = sessions.setdefault(row.session_id, PreparedSession(metadata, line_number))
        if metadata != session.metadata:
            raise ImportErrorDetail(
                f"Ligne {line_number} : métadonnées différentes de la ligne "
                f"{session.first_source_line} pour la session {row.session_id}."
            )

        if (row.type is SessionLineType.CONSUMED) != (row.session_line_decay is not None):
            raise ImportErrorDetail(
                f"Ligne {line_number} : decay obligatoire pour CONSUMED et interdit pour PRODUCED."
            )
        lot_id = None
        if row.type is SessionLineType.CONSUMED:
            try:
                lot_id = UUID(row.lot_id or "")
            except ValueError as exc:
                raise ImportErrorDetail(
                    f"Ligne {line_number} : lot_id UUID obligatoire pour CONSUMED."
                ) from exc

        line = HistoricalMiningLine(
            id=row.session_line_id,
            item_id=row.item_id,
            type=row.type,
            quantity=row.quantity,
            decay_tt=row.session_line_decay,
            lot_id=lot_id,
        )
        if row.type is SessionLineType.CONSUMED:
            session.consumed.append(line)
            continue

        previous = session.produced.get(row.item_id)
        if previous is not None:
            quantity = previous.quantity + line.quantity
            if quantity > MAX_QUANTITY:
                raise ImportErrorDetail(
                    f"Ligne {line_number} : quantité totale trop élevée pour {row.item_id}."
                )
            line = replace(previous, quantity=quantity)
        session.produced[row.item_id] = line

    return list(sessions.values())


async def import_sessions(sessions: list[PreparedSession]) -> None:
    """Commit all sessions and their lines in a single transaction."""
    from api.db.session import engine, session_factory
    from api.services.item_service import get_item_service
    from api.services.session_mining_service import get_session_mining_service

    try:
        async with session_factory.begin() as db:
            environment = await db.scalar(
                text("SELECT current_setting('mining_manager.environment', true)")
            )
            if environment != "development":
                raise ImportErrorDetail("Marqueur PostgreSQL de développement absent.")

            item_service = get_item_service(db)
            produced_item_ids = {item_id for batch in sessions for item_id in batch.produced}
            missing_items = []
            for item_id in sorted(produced_item_ids):
                if await item_service.get_item_with_economy(item_id=item_id) is None:
                    missing_items.append(str(item_id))
            if missing_items:
                raise ImportErrorDetail(
                    "Articles produits absents du catalogue : " + ", ".join(missing_items)
                )

            mining_service = get_session_mining_service(db)
            for batch in sessions:
                context = f"Session {batch.metadata.session_id}, ligne {batch.first_source_line}"
                try:
                    await mining_service.import_closed_session(
                        **batch.metadata.model_dump(),
                        lines=[*batch.consumed, *batch.produced.values()],
                    )
                except AppError as exc:
                    raise ImportErrorDetail(f"{context} : {exc}") from exc
                except DBAPIError as exc:
                    code = getattr(exc.orig, "sqlstate", None) or type(exc.orig).__name__
                    constraint = getattr(exc.orig.__cause__, "constraint_name", None)
                    detail = f"{code}, {constraint}" if constraint else code
                    raise ImportErrorDetail(
                        f"{context} : erreur PostgreSQL ({detail})."
                    ) from exc
    finally:
        await engine.dispose()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    args = parser.parse_args()

    try:
        validate_database_target()
        sessions = prepare_sessions(args.csv)
        asyncio.run(import_sessions(sessions))
    except (ImportErrorDetail, CsvReadError, OSError, UnicodeError) as exc:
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

    consumed = sum(len(session.consumed) for session in sessions)
    produced = sum(len(session.produced) for session in sessions)
    print(
        f"{len(sessions)} session(s), {consumed} consommation(s) avec decay "
        f"et {produced} ligne(s) de production importées."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())

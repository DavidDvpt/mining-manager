"""Import one local CSV of completed BUY or SELL transactions."""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import TYPE_CHECKING
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import ArgumentError, DBAPIError, SQLAlchemyError

from csv_reader import BuyRow, ImportErrorDetail, SellRow, read_trade_rows

if TYPE_CHECKING:
    from api.db.models import SessionTransactionTypeDetail
    from api.services import ItemService, LotService, SessionTransactionService
    from api.services.auth_service import AuthService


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
            elif not stackable and row.quantity != 1:
                raise ImportErrorDetail("Une vente non empilable doit porter sur une seule unité.")
            else:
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

    print(f"{len(rows)} ligne(s) CSV importée(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())

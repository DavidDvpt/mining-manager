"""Persistence operations for named transaction sessions."""

from collections.abc import Collection
from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import (
    Lot,
    Session,
    SessionLine,
    SessionLineType,
    SessionTransaction,
    SessionTransactionStatus,
    SessionTransactionType,
    SessionTransactionTypeDetail,
)


class SessionTransactionRepository:
    """Persist a transaction session and its first transaction line."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_amount_totals(
        self,
        *,
        user_id: UUID,
        transaction_origin_sell_session_ids: Collection[UUID],
    ) -> list[tuple[SessionTransactionType, SessionTransactionStatus | None, Decimal, Decimal, Decimal]]:
        """Aggregate amounts, limiting SELL rows to transaction-origin lots."""
        statement = (
            select(
                SessionTransaction.type,
                SessionTransaction.status,
                func.sum(SessionTransaction.tt),
                func.coalesce(func.sum(SessionTransaction.fee), 0),
                func.sum(SessionTransaction.ttc),
            )
            .join(Session, Session.id == SessionTransaction.session_id)
            .where(
                Session.user_id == user_id,
                or_(
                    SessionTransaction.type != SessionTransactionType.SELL,
                    SessionTransaction.session_id.in_(
                        transaction_origin_sell_session_ids
                    ),
                ),
            )
            .group_by(SessionTransaction.type, SessionTransaction.status)
        )
        return list((await self._session.execute(statement)).tuples().all())

    async def create_buy(
        self,
        *,
        user_id: UUID,
        item_id: UUID,
        lot_id: UUID | None,
        quantity: int | None,
        tt: Decimal,
        fee: Decimal | None,
        ttc: Decimal,
        type_detail: SessionTransactionTypeDetail,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
    ) -> tuple[Session, SessionLine]:
        """Persist a BUY and its optional historical session timestamps atomically."""

        session_dates = {}
        if started_at is not None:
            session_dates["started_at"] = started_at
        if ended_at is not None:
            session_dates["ended_at"] = ended_at
        transaction_session = Session(user_id=user_id, **session_dates)
        transaction_session.transaction = SessionTransaction(
            type=SessionTransactionType.BUY,
            status=None,
            type_detail=type_detail,
            tt=tt,
            fee=fee,
            ttc=ttc,
        )
        line = SessionLine(
            item_id=item_id,
            lot_id=lot_id,
            type=SessionLineType.PRODUCED,
            quantity=quantity,
        )
        transaction_session.lines.append(line)
        self._session.add(transaction_session)
        await self._session.flush()
        return transaction_session, line

    async def create_sell(
        self,
        *,
        user_id: UUID,
        lines: list[dict[str, object]],
        tt: Decimal,
        fee: Decimal | None,
        ttc: Decimal,
        type_detail: SessionTransactionTypeDetail = SessionTransactionTypeDetail.AUCTION,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
    ) -> tuple[Session, list[SessionLine]]:
        """Persist a SELL, its optional historical timestamps, and consumed lines.

        Input dictionaries contain only ``lot_id`` and ``quantity``; monetary
        values belong to the single session transaction.
        """

        return await self._create_consumed_session(
            user_id=user_id,
            lines=lines,
            tt=tt,
            fee=fee,
            ttc=ttc,
            transaction_type=SessionTransactionType.SELL,
            type_detail=type_detail,
            status=SessionTransactionStatus.RUNNING,
            started_at=started_at,
            ended_at=ended_at,
        )

    async def create_consumed(
        self,
        *,
        user_id: UUID,
        lines: list[dict[str, object]],
        tt: Decimal,
        fee: Decimal | None,
        ttc: Decimal,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
    ) -> tuple[Session, list[SessionLine]]:
        """Persist a completed CONSUMED session, lines, and optional timestamps."""

        return await self._create_consumed_session(
            user_id=user_id,
            lines=lines,
            tt=tt,
            fee=fee,
            ttc=ttc,
            transaction_type=SessionTransactionType.CONSUMED,
            status=SessionTransactionStatus.SOLDED,
            started_at=started_at,
            ended_at=ended_at,
        )

    async def _create_consumed_session(
        self,
        *,
        user_id: UUID,
        lines: list[dict[str, object]],
        tt: Decimal,
        fee: Decimal | None,
        ttc: Decimal,
        transaction_type: SessionTransactionType,
        status: SessionTransactionStatus,
        type_detail: SessionTransactionTypeDetail | None = None,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
    ) -> tuple[Session, list[SessionLine]]:
        """Persist a consumed session and optional timestamps with its lot lines."""

        session_dates = {}
        if started_at is not None:
            session_dates["started_at"] = started_at
        if ended_at is not None:
            session_dates["ended_at"] = ended_at
        transaction_session = Session(user_id=user_id, **session_dates)
        transaction_session.transaction = SessionTransaction(
            type=transaction_type,
            status=status,
            type_detail=type_detail,
            tt=tt,
            fee=fee,
            ttc=ttc,
        )
        created_lines: list[SessionLine] = []
        for values in lines:
            line = SessionLine(
                item_id=None,
                lot_id=values["lot_id"],
                type=SessionLineType.CONSUMED,
                quantity=values["quantity"],
            )
            transaction_session.lines.append(line)
            created_lines.append(line)
        self._session.add(transaction_session)
        await self._session.flush()
        return transaction_session, created_lines

    async def get_transaction_by_id(
        self, *, session_id: UUID, user_id: UUID
    ) -> SessionTransaction | None:
        """Load an owned transaction with its lines and lock it for updates."""

        statement = (
            select(SessionTransaction)
            .join(Session, Session.id == SessionTransaction.session_id)
            .options(
                joinedload(SessionTransaction.session).selectinload(Session.lines),
            )
            .where(
                SessionTransaction.session_id == session_id,
                Session.user_id == user_id,
            )
            .with_for_update(of=SessionTransaction)
        )
        return await self._session.scalar(statement)

    async def get_running_transactions(
        self, *, user_id: UUID
    ) -> list[SessionTransaction]:
        """Load the user's running transactions with their item and lot origins."""

        statement = (
            select(SessionTransaction)
            .join(Session, Session.id == SessionTransaction.session_id)
            .options(
                joinedload(SessionTransaction.session)
                .selectinload(Session.lines)
                .selectinload(SessionLine.lot)
                .selectinload(Lot.origin)
                .selectinload(SessionLine.item),
                joinedload(SessionTransaction.session)
                .selectinload(Session.lines)
                .selectinload(SessionLine.lot)
                .selectinload(Lot.tool_lot),
            )
            .where(
                Session.user_id == user_id,
                SessionTransaction.status == SessionTransactionStatus.RUNNING,
            )
            .order_by(Session.started_at.desc())
        )
        return list((await self._session.scalars(statement)).unique().all())

    async def patch_status(
        self, *, transaction: SessionTransaction, status: SessionTransactionStatus
    ) -> SessionTransaction:
        """Persist a validated transaction status patch."""

        transaction.status = status
        await self._session.flush()
        return transaction

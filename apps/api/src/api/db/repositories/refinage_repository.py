"""Persistence operations for refining sessions."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import (
    Item,
    Lot,
    Session,
    SessionLine,
    SessionLineDecay,
    SessionLineRefinage,
    SessionLineType,
    SessionRefinage,
)


class RefinageRepository:
    """Persist refining sessions, their lines and the refiner decay."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the request-scoped database session."""

        self._session = session

    async def get_total_decay(self, *, user_id: UUID) -> Decimal:
        """Sum recorded decay on owned refining sessions."""
        statement = (
            select(func.coalesce(func.sum(SessionLineDecay.decay_tt), 0))
            .join(SessionLine, SessionLine.id == SessionLineDecay.session_line_id)
            .join(Session, Session.id == SessionLine.session_id)
            .join(SessionRefinage, SessionRefinage.session_id == Session.id)
            .where(Session.user_id == user_id)
        )
        return await self._session.scalar(statement) or Decimal(0)

    async def create_mining_session(
        self, *, user_id: UUID, recipe_id: UUID, quantity: int,
        allocations: list[tuple[SessionLine, int]], refiner_lot_id: UUID, decay: Decimal,
        result_line: SessionLine,
    ) -> Session:
        """Record mining inputs and refiner decay without linking to mining stock."""

        now = datetime.now(timezone.utc)
        session = Session(user_id=user_id, started_at=now, ended_at=now, lines=[])
        session.refinage = SessionRefinage(refinage_recipe_id=recipe_id, clic=quantity)
        self._session.add(session)
        # The line validation trigger needs the refining specialization to exist.
        await self._session.flush()
        for source, used in allocations:
            session.lines.append(SessionLine(
                type=SessionLineType.CONSUMED, quantity=used,
                refinage=SessionLineRefinage(session_line_used_id=source.id),
            ))
        session.lines.append(SessionLine(
            type=SessionLineType.CONSUMED,
            lot_id=refiner_lot_id,
            quantity=1,
            decay=SessionLineDecay(decay_tt=decay),
        ))
        produced = SessionLine(
            item_id=result_line.item_id,
            type=SessionLineType.PRODUCED, quantity=quantity,
            refinage=SessionLineRefinage(session_line_used_id=result_line.id),
        )
        session.lines.append(produced)
        await self._session.flush()
        return session

    async def create_stock_session(
        self,
        *,
        user_id: UUID,
        recipe_id: UUID,
        quantity: int,
        result_item: Item,
        refiner_lot_id: UUID,
        decay: Decimal,
        allocations: list[tuple[Lot, int]],
    ) -> tuple[Session, SessionLine]:
        """Persist consumed input/refiner lines and the produced result line."""

        now = datetime.now(timezone.utc)
        session = Session(user_id=user_id, started_at=now, ended_at=now)
        session.refinage = SessionRefinage(
            refinage_recipe_id=recipe_id,
            clic=quantity,
        )
        for lot, used in allocations:
            session.lines.append(
                SessionLine(
                    type=SessionLineType.CONSUMED,
                    lot_id=lot.id,
                    quantity=used,
                )
            )
        session.lines.append(
            SessionLine(
                type=SessionLineType.CONSUMED,
                lot_id=refiner_lot_id,
                quantity=1,
                decay=SessionLineDecay(decay_tt=decay),
            )
        )
        produced = SessionLine(
            item_id=result_item.id,
            item=result_item,
            type=SessionLineType.PRODUCED,
            quantity=quantity,
        )
        session.lines.append(produced)
        self._session.add(session)
        await self._session.flush()
        return session, produced

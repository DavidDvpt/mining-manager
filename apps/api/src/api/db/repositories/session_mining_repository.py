"""Persistence operations for mining sessions and their cost lines."""

from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager, joinedload, selectinload

from api.db.models import (
    Item,
    Lot,
    Session,
    SessionLine,
    SessionLineDecay,
    SessionLineType,
    SessionMining,
    SessionMiningSearchType,
    SessionZone,
    User,
)


class SessionMiningRepository:
    """Persist and load the inventory data used by mining sessions."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_zone(
        self, *, zone_id: UUID, user_id: UUID
    ) -> SessionZone | None:
        """Return a session zone when it belongs to the requesting user."""

        return await self._session.scalar(
            select(SessionZone).where(
                SessionZone.id == zone_id,
                SessionZone.user_id == user_id,
            )
        )

    async def lock_user(self, *, user_id: UUID) -> None:
        """Lock an existing user row for serialized session creation."""

        await self._session.scalar(
            select(User).where(User.id == user_id).with_for_update()
        )

    async def get_open_session(
        self, *, user_id: UUID, include_equipment: bool = False
    ) -> Session | None:
        """Load the user's open mining session, optionally with its consumed equipment lines."""

        statement = (
            select(Session)
            .join(SessionMining, SessionMining.session_id == Session.id)
            .where(Session.user_id == user_id, Session.ended_at.is_(None))
        )
        if not include_equipment:
            return await self._session.scalar(statement)

        lines = joinedload(
            Session.lines.and_(SessionLine.type == SessionLineType.CONSUMED)
        )
        lots = lines.joinedload(SessionLine.lot)
        items = lots.joinedload(Lot.origin).joinedload(SessionLine.item)
        result = await self._session.execute(
            statement.options(
                contains_eager(Session.mining),
                lines.joinedload(SessionLine.decay),
                lots.joinedload(Lot.tool_lot),
                items.joinedload(Item.finder),
                items.joinedload(Item.excavator),
                items.joinedload(Item.finder_amplifier),
                items.joinedload(Item.enhancer),
                items.joinedload(Item.economy),
            )
        )
        return result.unique().scalars().first()

    async def get_session_for_close(
        self, *, session_id: UUID, user_id: UUID
    ) -> Session | None:
        """Lock the owned session and load lines, tool TT, catalogue roles and planned decay."""

        statement = (
            select(Session)
            .join(SessionMining, SessionMining.session_id == Session.id)
            .options(
                selectinload(Session.lines)
                .selectinload(SessionLine.lot)
                .selectinload(Lot.origin)
                .selectinload(SessionLine.item),
                selectinload(Session.lines)
                .selectinload(SessionLine.lot)
                .selectinload(Lot.tool_lot),
                selectinload(Session.lines).selectinload(SessionLine.decay),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.finder),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.excavator),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.finder_amplifier),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.enhancer),

            )
            .where(
                Session.id == session_id,
                Session.user_id == user_id,
            )
            .with_for_update()
        )
        return await self._session.scalar(statement)

    async def update_line_quantity(
        self, *, line: SessionLine, quantity: int, mode: str
    ) -> None:
        """Persist a line quantity under the database transition guard."""

        await self._session.execute(
            text(f"SET LOCAL app.session_line_update_mode = '{mode}'")
        )
        line.quantity = quantity
        await self._session.flush()

    async def update_session_line_decay(
        self, *, line: SessionLine, decay: Decimal
    ) -> None:
        """Create or update an excavator decay value for a session line."""

        if line.decay is None:
            line.decay = SessionLineDecay(decay_ttc=decay)
        else:
            line.decay.decay_ttc = decay
        await self._session.flush()

    async def close_session(self, *, session: Session) -> Session:
        """Set the session end date after all closing invariants are met."""

        session.ended_at = date.today()
        await self._session.flush()
        return session

    async def create(
        self,
        *,
        user_id: UUID,
        clic: int,
        zone_id: UUID | None,
        search_type: SessionMiningSearchType,
        tool_lines: list[dict[str, object]],
        enhancer_lines: list[UUID],
    ) -> Session:
        """Persist a mining session and its validated cost lines atomically."""

        mining_session = Session(user_id=user_id)
        mining_session.mining = SessionMining(
            clic=clic,
            session_zone_id=zone_id,
            search_type=search_type,
        )

        for values in tool_lines:
            line = SessionLine(
                type=SessionLineType.CONSUMED,
                lot_id=values["lot_id"],
            )
            decay = values.get("decay")
            if isinstance(decay, Decimal):
                line.decay = SessionLineDecay(decay_ttc=decay)
            mining_session.lines.append(line)

        self._session.add(mining_session)
        await self._session.flush()
        return mining_session

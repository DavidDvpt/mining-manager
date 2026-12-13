"""Persistence operations for mining sessions and their cost lines."""

from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager, joinedload, selectinload

from api.db.models import (
    Item,
    Lot,
    Session,
    SessionLine,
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

    async def list_for_user(self, *, user_id: UUID) -> list[Session]:
        """Load owned mining sessions with equipment and produced lines, newest first."""
        lines = selectinload(Session.lines)
        items = (
            lines.selectinload(SessionLine.lot)
            .selectinload(Lot.origin)
            .selectinload(SessionLine.item)
        )
        statement = (
            select(Session).join(SessionMining).where(Session.user_id == user_id)
            .options(selectinload(Session.mining), lines.selectinload(SessionLine.decay),
                     lines.selectinload(SessionLine.item).selectinload(Item.economy),
                     items.selectinload(Item.economy), items.selectinload(Item.finder),
                     items.selectinload(Item.finder_amplifier), items.selectinload(Item.enhancer))
            .order_by(Session.ended_at.desc().nulls_first(), Session.started_at.desc(), Session.id)
        )
        return list((await self._session.scalars(statement)).all())

    async def get_session_for_close(
        self, *, session_id: UUID, user_id: UUID
    ) -> Session | None:
        """Lock the session and eagerly load mining metadata, lines, tools and decay."""

        statement = (
            select(Session)
            .join(SessionMining, SessionMining.session_id == Session.id)
            .options(
                contains_eager(Session.mining),
                selectinload(Session.lines)
                .selectinload(SessionLine.lot)
                .selectinload(Lot.origin)
                .selectinload(SessionLine.item),
                selectinload(Session.lines)
                .selectinload(SessionLine.lot)
                .selectinload(Lot.tool_lot),
                selectinload(Session.lines).selectinload(SessionLine.decay),
                selectinload(Session.lines).selectinload(SessionLine.item).selectinload(Item.economy),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.finder),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.excavator),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.finder_amplifier),
                selectinload(Session.lines).selectinload(SessionLine.lot).selectinload(Lot.origin).selectinload(SessionLine.item).selectinload(Item.enhancer),

            )
            .where(
                Session.id == session_id,
                Session.user_id == user_id,
            )
            .with_for_update(of=Session)
            .execution_options(populate_existing=True)
        )
        return await self._session.scalar(statement)

    async def close_session(
        self, *, session: Session, ended_at: datetime | None = None
    ) -> Session:
        """Set the session end timestamp after all closing invariants are met."""

        session.ended_at = ended_at if ended_at is not None else datetime.now(timezone.utc)
        await self._session.flush()
        return session

    async def create(
        self,
        *,
        user_id: UUID,
        clic: int,
        zone_id: UUID | None,
        search_type: SessionMiningSearchType,
        probe_cost_tt: Decimal,
        session_id: UUID | None = None,
        started_at: datetime | None = None,
    ) -> Session:
        """Persist session configuration and its calculated total probe TT cost."""

        mining_session = Session(user_id=user_id)
        if session_id is not None:
            mining_session.id = session_id
        if started_at is not None:
            mining_session.started_at = started_at

        mining_session.mining = SessionMining(
            clic=clic,
            session_zone_id=zone_id,
            search_type=search_type,
            probe_cost_tt=probe_cost_tt,
        )

        self._session.add(mining_session)
        await self._session.flush()
        return mining_session

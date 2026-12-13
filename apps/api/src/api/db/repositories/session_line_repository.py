"""Persistence operations for session lines."""

from decimal import Decimal
from uuid import UUID

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import (
    Item,
    Lot,
    Material,
    Session,
    SessionLine,
    SessionLineDecay,
    SessionLineType,
)


class SessionLineRepository:
    """Load session lines within their owning session scope."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @property
    def session(self) -> AsyncSession:
        """Return the database session used by this repository."""

        return self._session

    async def insert_lines(self, *, lines: list[SessionLine]) -> None:
        """Persist the provided lines and their related records."""
        self._session.add_all(lines)
        await self._session.flush()

    async def create_produced_line(
        self, *, session: Session, item: Item, quantity: int
    ) -> SessionLine:
        """Persist a produced line for an existing mining session."""

        line = SessionLine(
            session_id=session.id,
            item_id=item.id,
            type=SessionLineType.PRODUCED,
            quantity=quantity,
            session=session,
            item=item,
        )
        self._session.add(line)
        await self._session.flush()
        return line

    async def update_quantity(
        self, *, line: SessionLine, quantity: int
    ) -> SessionLine:
        """Update only a produced line quantity under the database guard."""

        await self._session.execute(
            text("SET LOCAL app.session_line_update_mode = 'produced_qty'")
        )
        line.quantity = quantity
        await self._session.flush()
        return line

    async def update_enhancer_quantity(self, *, line: SessionLine, quantity: int) -> None:
        """Persist a reserved enhancer quantity under the database guard."""

        await self._session.execute(
            text("SET LOCAL app.session_line_update_mode = 'enhancer_qty'")
        )
        line.quantity = quantity
        await self._session.flush()

    async def create_mining_tool_lines(
        self, *, session: Session, tool_lines: dict[UUID, Decimal]
    ) -> None:
        """Insert each consumed tool line and its planned decay in one flush."""

        self._session.add_all(
            SessionLine(
                session=session,
                type=SessionLineType.CONSUMED,
                lot_id=lot_id,
                decay=SessionLineDecay(decay_tt=decay),
            )
            for lot_id, decay in tool_lines.items()
        )
        await self._session.flush()

    async def update_session_line_decay(self, *, line: SessionLine, decay: Decimal) -> None:
        """Persist an excavator's closing decay, including lines created without decay."""

        await self._session.execute(text("SET LOCAL app.session_line_update_mode = 'close'"))
        if line.decay is None:
            line.decay = SessionLineDecay(decay_tt=decay)
        else:
            line.decay.decay_tt = decay
        await self._session.flush()

    async def create_consumed_enhancer_line(
        self, *, session: Session, lot: Lot, quantity: int
    ) -> SessionLine:
        """Persist a consumed enhancer line tied directly to its inventory lot."""

        line = SessionLine(
            session_id=session.id,
            type=SessionLineType.CONSUMED,
            lot_id=lot.id,
            quantity=quantity,
            session=session,
            lot=lot,
        )
        self._session.add(line)
        await self._session.flush()
        return line

    async def has_origin_lot(self, *, session_line_id: UUID) -> bool:
        """Return whether a lot was created from the supplied session line."""

        statement = (
            select(Lot.id)
            .where(Lot.origin_id == session_line_id)
            .limit(1)
        )
        return await self._session.scalar(statement) is not None

    async def delete_line(self, *, line: SessionLine) -> None:
        """Delete a session line after its business invariants are checked."""

        await self._session.delete(line)
        await self._session.flush()

    async def list_produced_for_user(
        self, *, session_id: UUID, user_id: UUID, unconverted_only: bool = False
    ) -> list[SessionLine]:
        """Load owned produced lines, optionally excluding lines already converted to lots."""

        statement = (
            select(SessionLine)
            .join(Session, Session.id == SessionLine.session_id)
            .options(
                joinedload(SessionLine.item).joinedload(Item.economy),
                joinedload(SessionLine.item)
                .joinedload(Item.material)
                .joinedload(Material.material_type),
                joinedload(SessionLine.session),
            )
            .where(
                SessionLine.session_id == session_id,
                Session.user_id == user_id,
                SessionLine.type == SessionLineType.PRODUCED,
            )
        )
        if unconverted_only:
            origin_lot = (
                select(Lot.id)
                .where(Lot.origin_id == SessionLine.id)
                .exists()
            )
            statement = statement.where(~origin_lot).execution_options(populate_existing=True)

        return list((await self._session.scalars(statement)).all())

    async def get_session_line_for_user(
        self,
        *,
        session_line_id: UUID,
        user_id: UUID,
        session_id: UUID | None = None,
    ) -> SessionLine | None:
        """Return an owned session line, optionally scoped to its session."""

        conditions = [
            SessionLine.id == session_line_id,
            Session.user_id == user_id,
        ]
        if session_id is not None:
            conditions.append(SessionLine.session_id == session_id)

        statement = (
            select(SessionLine)
            .join(Session, Session.id == SessionLine.session_id)
            .options(joinedload(SessionLine.item), joinedload(SessionLine.session))
            .where(*conditions)
            .with_for_update(of=SessionLine)
        )
        return await self._session.scalar(statement)

    async def get_produced_line_for_item(
        self,
        *,
        session_id: UUID,
        item_id: UUID,
        user_id: UUID,
    ) -> SessionLine | None:
        """Lock one matching produced line for claim increments when an item has several lines."""

        statement = (
            select(SessionLine)
            .join(Session, Session.id == SessionLine.session_id)
            .options(joinedload(SessionLine.item), joinedload(SessionLine.session))
            .where(
                SessionLine.session_id == session_id,
                SessionLine.item_id == item_id,
                SessionLine.type == SessionLineType.PRODUCED,
                Session.user_id == user_id,
            )
            .order_by(SessionLine.id)
            .limit(1)
            .with_for_update(of=SessionLine)
        )
        return await self._session.scalar(statement)

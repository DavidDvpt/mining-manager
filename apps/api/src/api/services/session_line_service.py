"""Business operations for session lines."""

from contextlib import asynccontextmanager
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError, UnprocessingError
from api.db.models import Item, Session, SessionLine, SessionLineType
from api.db.repositories import SessionLineRepository
from api.services.session_loot_service import (
    SessionLootService,
    get_session_loot_service,
)
from api.services.session_service import SessionService, get_session_service

if TYPE_CHECKING:
    from api.services.lot_service import LotService


@asynccontextmanager
async def _transaction_scope(session: AsyncSession):
    """Open a transaction or savepoint for a session-line operation."""

    transaction = session.begin_nested() if session.in_transaction() else session.begin()
    async with transaction:
        yield


class SessionLineService:
    """Provide session-line queries with ownership enforcement."""

    def __init__(
        self,
        repository: SessionLineRepository,
        session_service: SessionService | None = None,
        session_loot_service: SessionLootService | None = None,
        lot_service: "LotService | None" = None,
    ) -> None:
        self._repository = repository
        self._session_service = session_service or get_session_service(
            repository.session
        )
        self._session_loot_service = session_loot_service or get_session_loot_service(
            repository.session
        )
        self._lot_service = lot_service

    async def list_produced_lines(self, *, session_id: UUID, user_id: UUID) -> list[SessionLine]:
        """Return produced lines for an owned mining session, rejecting unknown sessions."""
        await self._session_service.get_mining_session_for_user(session_id=session_id, user_id=user_id)
        return await self._repository.list_produced_for_user(session_id=session_id, user_id=user_id)

    async def refine_mining_lines(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
        source_line_id: UUID,
        origin_id: UUID,
        requirements: dict[UUID, int],
        result_item: Item,
        quantity: int,
    ) -> SessionLine:
        """Allocate ingredients within the locked open session and replace their exact TT."""

        async with _transaction_scope(self._repository.session):
            mining_session = await self._session_service.get_mining_session_for_user(
                session_id=session_id, user_id=user_id
            )
            if mining_session.ended_at is not None:
                raise UnprocessingError("The mining session is closed")

            lines = await self._repository.list_produced_for_user(
                session_id=session_id, user_id=user_id, unconverted_only=True
            )
            source = next((line for line in lines if line.id == source_line_id), None)
            if source is None:
                raise AppError(404, "Produced session line not found")
            if source.item_id != origin_id or (source.quantity or 0) <= 0:
                raise UnprocessingError("The selected line cannot be used for this recipe")

            remaining = requirements.copy()
            allocations: list[tuple[SessionLine, int]] = []
            consumed_tt = Decimal(0)
            ordered_lines = sorted(lines, key=lambda line: (line.id != source_line_id, line.id))
            for line in ordered_lines:
                item_id = line.item_id
                if item_id is None:
                    continue
                used = min(remaining.get(item_id, 0), line.quantity or 0)
                if used <= 0:
                    continue
                unit_tt = line.item.economy.tt if line.item and line.item.economy else None
                if unit_tt is None:
                    raise UnprocessingError("A required resource has no TT value")
                consumed_tt += unit_tt * used
                allocations.append((line, used))
                remaining[item_id] -= used

            if any(remaining.values()):
                raise UnprocessingError("One of the required mining resources is insufficient")
            result_tt = result_item.economy.tt if result_item.economy else None
            if result_tt is None or consumed_tt != result_tt * quantity:
                raise UnprocessingError("This recipe does not preserve the mining loot TT")

            for line, used in allocations:
                await self._repository.update_quantity(
                    line=line, quantity=(line.quantity or 0) - used
                )
            return await self._repository.create_produced_line(
                session=mining_session,
                item=result_item,
                quantity=quantity,
            )

    async def _get_open_produced_line(
        self,
        *,
        session_id: UUID,
        session_line_id: UUID,
        user_id: UUID,
    ) -> SessionLine:
        """Load an owned produced line from an open mining session."""

        mining_session = await self._session_service.get_mining_session_for_user(
            session_id=session_id, user_id=user_id
        )
        if mining_session.ended_at is not None:
            raise UnprocessingError("The mining session is closed")

        line = await self._repository.get_session_line_for_user(
            session_id=session_id,
            session_line_id=session_line_id,
            user_id=user_id,
        )
        if line is None or line.type is not SessionLineType.PRODUCED:
            raise AppError(404, "Produced session line not found")
        return line

    async def create_produced_line(
        self,
        *,
        session_id: UUID,
        item_id: UUID,
        quantity: int,
        user_id: UUID,
    ) -> SessionLine:
        """Create an owned produced line for an open mining session."""

        async with _transaction_scope(self._repository.session):
            mining_session = await self._session_service.get_mining_session_for_user(
                session_id=session_id, user_id=user_id
            )
            if mining_session.ended_at is not None:
                raise UnprocessingError("The mining session is closed")

            item = await self._session_loot_service.get_item(item_id=item_id)
            if item is None:
                raise AppError(404, "Item is not available as mining loot")
            return await self._repository.create_produced_line(
                session=mining_session, item=item, quantity=quantity
            )

    async def update_produced_line_quantity(
        self,
        *,
        session_id: UUID,
        session_line_id: UUID,
        quantity: int,
        user_id: UUID,
    ) -> SessionLine:
        """Update only the quantity of an owned produced mining line."""

        async with _transaction_scope(self._repository.session):
            line = await self._get_open_produced_line(
                session_id=session_id,
                session_line_id=session_line_id,
                user_id=user_id,
            )
            return await self._repository.update_quantity(
                line=line, quantity=quantity
            )

    async def increment_produced_line_for_item(
        self,
        *,
        session_id: UUID,
        item_id: UUID,
        quantity: int,
        user_id: UUID,
    ) -> SessionLine:
        """Add claim quantity to a produced line without an originating lot."""

        async with _transaction_scope(self._repository.session):
            mining_session = await self._session_service.get_mining_session_for_user(
                session_id=session_id, user_id=user_id
            )
            if mining_session.ended_at is not None:
                raise UnprocessingError("The mining session is closed")

            line = await self._repository.get_produced_line_for_item(
                session_id=session_id,
                item_id=item_id,
                user_id=user_id,
            )
            if line is None:
                item = await self._session_loot_service.get_item(item_id=item_id)
                if item is None:
                    raise AppError(404, "Item is not available as mining loot")
                return await self._repository.create_produced_line(
                    session=mining_session,
                    item=item,
                    quantity=quantity,
                )
            if await self._repository.has_origin_lot(session_line_id=line.id):
                raise UnprocessingError(
                    "A produced line with an originating lot cannot be incremented"
                )
            return await self._repository.update_quantity(
                line=line,
                quantity=(line.quantity or 0) + quantity,
            )

    async def delete_produced_line(
        self,
        *,
        session_id: UUID,
        session_line_id: UUID,
        user_id: UUID,
    ) -> None:
        """Delete an owned produced line that has no originating lot."""

        async with _transaction_scope(self._repository.session):
            line = await self._get_open_produced_line(
                session_id=session_id,
                session_line_id=session_line_id,
                user_id=user_id,
            )
            if await self._repository.has_origin_lot(session_line_id=line.id):
                raise UnprocessingError(
                    "A produced line with an originating lot cannot be deleted"
                )

            await self._repository.delete_line(line=line)

    async def get_session_line_for_user(
        self, *, session_line_id: UUID, user_id: UUID
    ) -> SessionLine | None:
        """Return a session line only when its parent session belongs to a user."""

        return await self._repository.get_session_line_for_user(
            session_line_id=session_line_id,
            user_id=user_id,
        )

    async def create_mining_tool_lines(
        self, *, session: Session, tool_lines: dict[UUID, Decimal]
    ) -> None:
        """Store planned decay for each tool lot in the session creation transaction."""

        await self._repository.create_mining_tool_lines(
            session=session, tool_lines=tool_lines
        )

    async def set_mining_tool_decay(self, *, line: SessionLine, decay: Decimal) -> None:
        """Validate and record final excavator decay in the closing transaction."""

        if decay < 0:
            raise UnprocessingError("Tool decay cannot be negative")
        await self._repository.update_session_line_decay(line=line, decay=decay)

    async def set_final_produced_quantity(self, *, line: SessionLine, quantity: int) -> None:
        """Save the confirmed produced quantity before creating its inventory lot."""

        if quantity < 0:
            raise UnprocessingError("Produced quantity cannot be negative")
        if line.quantity != quantity:
            await self._repository.update_quantity(line=line, quantity=quantity)

    def _inventory(self) -> "LotService":
        """Return the inventory service on the same transaction as the session lines."""

        from api.services.lot_service import get_lot_service

        return self._lot_service or get_lot_service(self._repository.session)

    @staticmethod
    def get_legacy_mining_enhancer_lines(lines: list[SessionLine]) -> list[SessionLine]:
        """Identify provisional lot-backed enhancer lines from sessions opened before Redis."""
        return [
            line
            for line in lines
            if line.type is SessionLineType.CONSUMED
            and line.lot is not None
            and line.lot.origin is not None
            and line.lot.origin.item is not None
            and line.lot.origin.item.enhancer is not None
        ]

    async def finalize_mining_enhancers(
        self,
        *,
        session: Session,
        user_id: UUID,
        lines: list[SessionLine],
        quantities: dict[UUID, int],
    ) -> None:
        """Persist and debit FIFO allocations for positive usage in the closing transaction."""

        for line in self.get_legacy_mining_enhancer_lines(lines):
            await self._repository.delete_line(line=line)

        lot_service = self._inventory()
        for item_id, quantity in sorted(quantities.items()):
            if quantity == 0:
                continue
            _, lots, stock = await lot_service.get_fifo_lots(user_id=user_id, item_id=item_id)
            if quantity > stock:
                raise UnprocessingError("Insufficient enhancer quantity available")
            allocations = await lot_service.allocate_fifo_quantity(lots=lots, quantity=quantity)
            for lot, allocated in allocations:
                await self._repository.create_consumed_enhancer_line(
                    session=session, lot=lot, quantity=allocated
                )
            await lot_service.consume_for_consumption(lots=allocations)


def get_session_line_service(session: AsyncSession) -> SessionLineService:
    """Build a session-line service for the current database session."""

    return SessionLineService(
        SessionLineRepository(session),
        get_session_service(session),
        get_session_loot_service(session),
    )

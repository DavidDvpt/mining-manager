"""Business operations for session lines."""

from dataclasses import dataclass
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError, UnprocessingError
from api.db import transaction_scope
from api.db.models import Item, Session, SessionLine, SessionLineDecay, SessionLineType
from api.db.repositories import RefinageRecipeRepository, SessionLineRepository
from api.services.refinage_recipe_service import RefinageRecipeService
from api.services.session_loot_service import (
    SessionLootService,
    get_session_loot_service,
)
from api.services.session_service import SessionService, get_session_service

if TYPE_CHECKING:
    from api.services.lot_service import LotService


@dataclass(frozen=True)
class HistoricalMiningLine:
    """Source data for a produced item or consumed lot."""

    id: UUID
    item_id: UUID
    type: SessionLineType
    quantity: int
    decay_tt: Decimal | None
    lot_id: UUID | None


class SessionLineService:
    """Provide session-line queries with ownership enforcement."""

    def __init__(
        self,
        repository: SessionLineRepository,
        session_service: SessionService | None = None,
        session_loot_service: SessionLootService | None = None,
        recipe_service: RefinageRecipeService | None = None,
    ) -> None:
        self._repository = repository
        self._session_service = session_service or get_session_service(
            repository.session
        )
        self._session_loot_service = session_loot_service or get_session_loot_service(
            repository.session
        )
        self._recipe_service = recipe_service or RefinageRecipeService(
            RefinageRecipeRepository(repository.session)
        )

    async def import_mining_lines(
        self, *, session: Session, source_lines: list[HistoricalMiningLine]
    ) -> None:
        """Record historical lines and attach the decay of each consumed item."""
        if session.ended_at is not None or session.mining is None:
            raise UnprocessingError("Historical lines require an open mining session")

        inventory = self._inventory()
        lines = []
        for source in source_lines:
            consumed = source.type is SessionLineType.CONSUMED
            decay = None
            if consumed:
                if source.lot_id is None or source.decay_tt is None:
                    raise UnprocessingError("Consumed historical lines require a lot and decay")
                lot = await inventory.get_lot_by_id(
                    user_id=session.user_id, lot_id=source.lot_id
                )
                if lot.origin.item_id != source.item_id:
                    raise UnprocessingError(f"Lot {lot.id} does not match item {source.item_id}")
                decay = SessionLineDecay(decay_tt=source.decay_tt)

            lines.append(
                SessionLine(
                    id=source.id,
                    session_id=session.id,
                    item_id=None if consumed else source.item_id,
                    lot_id=source.lot_id if consumed else None,
                    type=source.type,
                    quantity=source.quantity,
                    decay=decay,
                )
            )
        await self._repository.insert_lines(lines=lines)

    async def list_produced_lines(
        self, *, session_id: UUID, user_id: UUID
    ) -> list[tuple[SessionLine, bool]]:
        """Return an owned session's produced lines, each with whether a recipe uses its item.

        The session is read without a lock so that a pending write never delays the page.
        """
        await self._session_service.get_mining_session_for_user(
            session_id=session_id,
            user_id=user_id,
            for_update=False,
        )
        lines = await self._repository.list_produced_for_user(
            session_id=session_id,
            user_id=user_id,
        )
        origins = await self._recipe_service.list_origin_ids() if lines else set()
        return [(line, line.item_id in origins) for line in lines]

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
    ) -> tuple[SessionLine, list[tuple[SessionLine, int]]]:
        """Allocate ingredients within the locked open session and replace their exact TT."""

        async with transaction_scope(self._repository.session):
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
            result = await self._repository.create_produced_line(
                session=mining_session,
                item=result_item,
                quantity=quantity,
            )
            return result, allocations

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

        async with transaction_scope(self._repository.session):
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

        async with transaction_scope(self._repository.session):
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

        async with transaction_scope(self._repository.session):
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

        async with transaction_scope(self._repository.session):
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

        return get_lot_service(self._repository.session)

    @staticmethod
    def get_mining_enhancer_lines(lines: list[SessionLine]) -> list[SessionLine]:
        """Identify the consumed lines that track selections and allocations."""

        return [
            line
            for line in lines
            if line.type is SessionLineType.CONSUMED
            and line.lot is not None
            and line.lot.origin is not None
            and line.lot.origin.item is not None
            and line.lot.origin.item.enhancer is not None
        ]

    @staticmethod
    def get_mining_enhancer_quantities(lines: list[SessionLine]) -> dict[UUID, int]:
        """Sum allocations by enhancer item, preserving selections with zero usage."""

        quantities: dict[UUID, int] = {}
        for line in lines:
            item_id = line.lot.origin.item_id
            quantities[item_id] = quantities.get(item_id, 0) + (line.quantity or 0)
        return quantities

    async def create_mining_enhancer_lines(
        self, *, session: Session, user_id: UUID, item_ids: list[UUID],
    ) -> None:
        """Link each selected enhancer to its first available FIFO lot."""

        inventory = self._inventory()
        for item_id in sorted(item_ids):
            _, lots, _ = await inventory.get_fifo_lots(user_id=user_id, item_id=item_id)
            if not lots:
                raise UnprocessingError("Insufficient enhancer quantity available")
            await self._repository.create_consumed_enhancer_line(
                session=session, lot=lots[0], quantity=0,
            )

    async def adjust_mining_enhancer(
        self, *, session: Session, user_id: UUID, item_id: UUID, delta: int,
    ) -> int:
        """Reserve one unit FIFO or release the most recent FIFO allocation."""

        if delta not in (-1, 1):
            raise UnprocessingError("Invalid enhancer adjustment")
        lines = [
            line for line in self.get_mining_enhancer_lines(session.lines)
            if line.lot.origin.item_id == item_id
        ]
        if not lines:
            raise UnprocessingError("The enhancer is not equipped in this session")

        used = sum(line.quantity or 0 for line in lines)
        inventory = self._inventory()
        if delta > 0:
            _, lots, _ = await inventory.get_fifo_lots(user_id=user_id, item_id=item_id)
            if not lots:
                raise UnprocessingError("Invalid enhancer quantity")
            lot = lots[0]
            line = next((line for line in lines if line.lot_id == lot.id), None)
            await inventory.adjust_consumption_reservation(lot=lot, delta=delta)
            if line is None:
                await self._repository.create_consumed_enhancer_line(
                    session=session, lot=lot, quantity=1,
                )
            else:
                await self._repository.update_enhancer_quantity(
                    line=line, quantity=(line.quantity or 0) + 1,
                )
        else:
            if used == 0:
                raise UnprocessingError("Invalid enhancer quantity")
            line = max(
                (line for line in lines if line.quantity),
                key=lambda line: (line.lot.created_at, line.lot_id),
            )
            lot = await inventory.get_lot_by_id(user_id=user_id, lot_id=line.lot_id)
            await inventory.adjust_consumption_reservation(lot=lot, delta=delta)
            await self._repository.update_enhancer_quantity(
                line=line, quantity=(line.quantity or 0) - 1,
            )
        return used + delta

    async def set_mining_enhancer_quantities(
        self, *, session: Session, user_id: UUID, quantities: dict[UUID, int],
    ) -> None:
        """Move each equipped enhancer counter to its confirmed value, releasing stock first."""

        recorded = self.get_mining_enhancer_quantities(
            self.get_mining_enhancer_lines(session.lines)
        )
        if not quantities.keys() <= recorded.keys():
            raise UnprocessingError("The enhancer is not equipped in this session")
        deltas = {item_id: quantity - recorded[item_id] for item_id, quantity in quantities.items()}
        for item_id, delta in sorted(deltas.items(), key=lambda entry: (entry[1], entry[0])):
            step = 1 if delta > 0 else -1
            for _ in range(abs(delta)):
                await self.adjust_mining_enhancer(
                    session=session, user_id=user_id, item_id=item_id, delta=step,
                )

    async def finalize_mining_enhancers(
        self, *, user_id: UUID, lines: list[SessionLine],
    ) -> None:
        """Settle each lot's exact reservation and remove unused selections."""

        inventory = self._inventory()
        enhancer_lines = self.get_mining_enhancer_lines(lines)
        fifo_lines = sorted(
            enhancer_lines,
            key=lambda line: (line.lot.origin.item_id, line.lot.created_at, line.lot_id),
        )
        for line in fifo_lines:
            if line.quantity:
                lot = await inventory.get_lot_by_id(user_id=user_id, lot_id=line.lot_id)
                await inventory.settle_consumption_reservation(lot=lot, quantity=line.quantity)
            else:
                await self._repository.delete_line(line=line)


def get_session_line_service(session: AsyncSession) -> SessionLineService:
    """Build a session-line service for the current database session."""

    return SessionLineService(
        SessionLineRepository(session),
        get_session_service(session),
        get_session_loot_service(session),
    )

"""Business operations for inventory lots."""

from collections.abc import Collection
from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError, UnprocessingError
from api.db import transaction_scope
from api.db.models import Item, Lot, LotKind, LotType, SessionLine, SessionLineType
from api.db.repositories.lot_repository import LotRepository
from api.entities import is_limited_item
from api.entities.lot_valuation import LotValuation

from .item_service import ItemService, get_item_service
from .session_line_service import SessionLineService, get_session_line_service


class LotService:
    """Provide lot creation and FIFO inventory use cases."""

    def __init__(
        self,
        session: AsyncSession,
        repository: LotRepository,
        item_service: ItemService,
        session_line_service: SessionLineService,
    ) -> None:
        self._session = session
        self._repository = repository
        self._item_service = item_service
        self._session_line_service = session_line_service

    async def get_produced_valuations_by_session(
        self, *, user_id: UUID, session_ids: Collection[UUID]
    ) -> dict[UUID, Decimal]:
        """Return final valuations of owned produced lots grouped by session."""

        return await self._repository.get_produced_valuations_by_session(
            user_id=user_id, session_ids=session_ids
        )

    async def get_transaction_origin_sell_session_ids(
        self, *, user_id: UUID
    ) -> list[UUID]:
        """Return sales whose consumed lots all originate from transactions."""

        return await self._repository.get_transaction_origin_sell_session_ids(
            user_id=user_id
        )

    async def get_transaction_lot_profit(self, *, user_id: UUID) -> Decimal:
        """Return realized profit accumulated across owned transaction lots."""

        return await self._repository.get_transaction_lot_profit(user_id=user_id)

    async def create_lot(
        self,
        *,
        user_id: UUID,
        kind: LotKind,
        session_line_id: UUID,
        quantity: int,
        tt: Decimal | None,
        tier: int | None = None,
        final_valuation: Decimal = Decimal(0),
        lot_type: LotType = LotType.TRANSACTION,
    ) -> Lot:
        """Create a lot for an owned produced session line.

        The connected user's identifier is the lot owner. The session-line
        service verifies that the line belongs to the same user.
        """

        async with transaction_scope(self._session):
            session_line = await self._session_line_service.get_session_line_for_user(
                session_line_id=session_line_id,
                user_id=user_id,
            )
            if session_line is None:
                raise AppError(404, "Session line not found")
            if session_line.type is not SessionLineType.PRODUCED:
                raise UnprocessingError("Only produced session lines can create lots")

            if kind is LotKind.TOOL and quantity != 1:
                raise UnprocessingError("Tool quantity must be 1")
            if kind is LotKind.TOOL and tt is None:
                raise UnprocessingError("tt is required for tools")
            return await self._repository.create(
                user_id=user_id,
                session_line=session_line,
                kind=kind.value,
                quantity=quantity,
                tt=tt if kind is LotKind.TOOL else None,
                lot_type=lot_type,
                **({"final_valuation": final_valuation} if final_valuation else {}),
            )

    async def get_fifo_lots(
        self, *, user_id: UUID, item_id: UUID
    ) -> tuple[Item, list[Lot], int]:
        """Return an item, its usable FIFO lots, and their total quantity.

        The repository enforces ownership, active status, positive quantity,
        and FIFO ordering. Non-stackable items raise HTTP 409.
        """

        await self._validate_stackable_item(item_id=item_id)
        item, lots, total_quantity = await self._repository.get_fifo_lots_for_item(
            user_id=user_id,
            item_id=item_id,
        )
        if item is None:
            raise AppError(404, "Item not found")
        return item, lots, total_quantity

    async def get_purchase_valuations(
        self, *, user_id: UUID, lot_ids: Collection[UUID]
    ) -> dict[UUID, LotValuation]:
        """Price owned lots using their original purchase session."""
        amounts = await self._repository.get_purchase_amounts(user_id=user_id, lot_ids=lot_ids)
        return {lot_id: LotValuation(tt, ttc) for lot_id, tt, ttc in amounts}

    async def estimate_stackable_usage_ttc(
        self, *, user_id: UUID, item_id: UUID, quantity: int, unit_tt: Decimal
    ) -> Decimal:
        """Estimate FIFO cost without locking stock or assigning lots."""
        _, lots, stock = await self._repository.get_fifo_lots_for_item(
            user_id=user_id, item_id=item_id, lock=False
        )
        allocated_quantity = min(quantity, stock)
        if not allocated_quantity:
            return quantity * unit_tt
        allocations = await self.allocate_fifo_quantity(lots=lots, quantity=allocated_quantity)
        prices = await self.get_purchase_valuations(
            user_id=user_id, lot_ids=[lot.id for lot, _ in allocations]
        )
        total = (quantity - allocated_quantity) * unit_tt
        for lot, count in allocations:
            tt = count * unit_tt
            price = prices.get(lot.id)
            total += price.consumption_ttc(tt) if price is not None else tt
        return total

    async def get_owned_stackables(self, *, user_id: UUID) -> list[tuple[UUID, str, int | None]]:
        """Return owned stackable items with positive stock."""
        return await self._repository.get_owned_stackables(user_id=user_id)

    async def lock_stock_quantities(self, *, user_id: UUID, item_id: UUID) -> tuple[int, int]:
        """Lock current lots and return their total and reserved quantities."""
        await self._validate_stackable_item(item_id=item_id)
        lots = await self._repository.lock_stock_lots(user_id=user_id, item_id=item_id)
        return sum(lot.qty for lot in lots), sum(lot.reserved for lot in lots)

    async def get_stock_quantities(
        self, *, user_id: UUID, item_id: UUID
    ) -> tuple[int, int]:
        """Return total and reserved inventory for any catalogue item."""

        if await self._item_service.is_item_stackable(item_id=item_id) is None:
            raise AppError(404, "Item not found")
        return await self._repository.get_stock_quantities(
            user_id=user_id, item_id=item_id
        )

    async def get_available_quantity(self, *, user_id: UUID, item_id: UUID) -> int:
        """Return one stackable item's active, unreserved stock quantity."""

        await self._validate_stackable_item(item_id=item_id)
        return await self._repository.get_available_quantity_for_item(
            user_id=user_id,
            item_id=item_id,
        )

    async def get_total_quantities(
        self, *, user_id: UUID, item_ids: Collection[UUID]
    ) -> dict[UUID, int]:
        """Return total owned stock grouped by item, including reservations."""
        return await self._repository.get_total_quantities(user_id=user_id, item_ids=item_ids)

    async def get_available_quantities(
        self, *, user_id: UUID, item_ids: Collection[UUID]
    ) -> dict[UUID, int]:
        """Return active, unreserved stock grouped by the requested item IDs."""

        return await self._repository.get_available_quantities(
            user_id=user_id,
            item_ids=item_ids,
        )

    async def _validate_stackable_item(self, *, item_id: UUID) -> None:
        """Validate that an item exists and can use stackable lot stock."""

        stackable = await self._item_service.is_item_stackable(item_id=item_id)
        if stackable is False:
            raise UnprocessingError("Item is not stackable")
        if stackable is None:
            raise AppError(404, "Item not found")

    async def allocate_fifo_quantity(
        self, *, lots: list[Lot], quantity: int
    ) -> list[tuple[Lot, int]]:
        """Allocate a quantity across already locked lots in FIFO order."""

        if quantity < 1:
            raise UnprocessingError("Quantity must be at least 1")

        remaining = quantity
        allocations: list[tuple[Lot, int]] = []
        for lot in lots:
            available_quantity = lot.qty - lot.reserved
            allocated_quantity = min(remaining, available_quantity)
            if allocated_quantity <= 0:
                continue
            allocations.append((lot, allocated_quantity))
            remaining -= allocated_quantity
            if remaining == 0:
                break

        if remaining != 0:
            raise UnprocessingError("Unable to allocate the requested quantity")
        return allocations

    async def get_unstackable_lot(self, *, user_id: UUID, lot_id: UUID) -> Lot:
        """Return an owned unstackable lot with its item-specific details."""

        lot = await self._repository.get_unstackable_lot(
            user_id=user_id,
            lot_id=lot_id,
        )
        if lot is None:
            raise AppError(404, "Lot not found")
        if lot.origin is None or lot.origin.item is None:
            raise AppError(404, "Item not found")
        stackable = await self._item_service.is_item_stackable(
            item_id=lot.origin.item.id
        )
        if stackable is True:
            raise UnprocessingError("Only unstackable items have lots")
        if stackable is None:
            raise AppError(404, "Item not found")
        if lot.tool_lot is None:
            raise UnprocessingError("Lot is not an unstackable tool lot")
        return lot

    async def get_unstackable_lots_for_item(
        self, *, user_id: UUID, item_id: UUID
    ) -> list[Lot]:
        """Return available unstackable lots for one catalogue item."""

        return await self._repository.get_unstackable_lots_for_item(
            user_id=user_id,
            item_id=item_id,
        )

    async def get_unstackable_lots_for_items(
        self, *, user_id: UUID, item_ids: Collection[UUID]
    ) -> list[Lot]:
        """Return available tool lots for the user's requested catalogue items."""

        return await self._repository.get_unstackable_lots_for_items(
            user_id=user_id, item_ids=item_ids
        )

    async def set_default_tool_lot(self, *, user_id: UUID, lot_id: UUID) -> Lot:
        """Set an owned finder, excavator, or refiner lot as the default.

        The database trigger clears the previous default in the same category;
        this service validates ownership and the eligible catalogue type.
        """

        async with self._session.begin():
            lot = await self._repository.get_tool_lot_for_default(
                user_id=user_id, lot_id=lot_id
            )
            if lot is None:
                raise AppError(404, "Lot not found")
            if lot.origin is None or lot.origin.item is None or lot.tool_lot is None:
                raise UnprocessingError("Lot is not an unstackable tool lot")
            item = lot.origin.item
            if item.finder is None and item.excavator is None and item.refiner is None:
                raise UnprocessingError(
                    "Only finder, excavator, or refiner lots can be default"
                )
            await self._repository.set_default_tool_lot(lot=lot)
            return lot

    async def consume_tool_decay(
        self, *, user_id: UUID, lot_id: UUID, decay: Decimal,
        confirmed_tt: Decimal | None = None,
    ) -> Lot:
        """Debit an available tool, clamping unlimited TT at zero and validating limited TT."""

        if decay < 0 or (confirmed_tt is not None and confirmed_tt < 0):
            raise UnprocessingError("Tool decay and TT cannot be negative")
        lot = await self.get_unstackable_lot(user_id=user_id, lot_id=lot_id)
        if decay == 0 and confirmed_tt is None:
            return lot
        if not lot.is_active or lot.qty - lot.reserved < 1:
            raise UnprocessingError("The selected tool is no longer available")

        tt = lot.tool_lot.tt
        if is_limited_item(lot.origin.item):
            if tt is None or decay > tt:
                raise UnprocessingError("Tool decay exceeds the available TT")
            remaining = tt - decay
            if confirmed_tt is not None and confirmed_tt != remaining:
                raise UnprocessingError("Amplifier TT must match its remaining stock")
            return await self._repository.update_tool_lot(
                lot=lot, tier=lot.tool_lot.tier, tt=remaining, is_active=remaining > 0,
            )

        remaining = (
            confirmed_tt
            if confirmed_tt is not None
            else max(Decimal(0), (tt or Decimal(0)) - decay)
        )
        if remaining == tt:
            return lot
        return await self._repository.update_tool_lot(
            lot=lot, tier=lot.tool_lot.tier, tt=remaining, is_active=lot.is_active,
        )

    async def update_unstackable_lot(
        self,
        *,
        user_id: UUID,
        lot_id: UUID,
        tier: int | None,
        tt: Decimal | None,
    ) -> Lot:
        """Update unlimited-tool TT and finder/excavator tiers.

        The lot must belong to the user and be a tool lot. At least one value
        must be supplied; refiner tiers are rejected because refiner tiers are
        not supported by the catalogue model. Limited-tool TT is changed only
        by consumption workflows, never by this manual update.
        """

        if tier is None and tt is None:
            raise UnprocessingError("At least one tool attribute is required")

        async with self._session.begin():
            lot = await self._repository.get_unstackable_lot(
                user_id=user_id,
                lot_id=lot_id,
            )
            if lot is None:
                raise AppError(404, "Lot not found")
            if lot.origin is None or lot.origin.item is None or lot.tool_lot is None:
                raise UnprocessingError("Lot is not an unstackable tool lot")

            item = lot.origin.item
            is_finder_or_excavator = (
                item.finder is not None or item.excavator is not None
            )
            is_refiner = item.refiner is not None
            if tier is not None and not is_finder_or_excavator:
                if is_refiner:
                    raise UnprocessingError("Refiner lots do not support tier")
                raise UnprocessingError("Only finder or excavator lots support tier")

            if tt is not None and is_limited_item(item):
                raise UnprocessingError("Limited tool TT cannot be updated manually")

            effective_tt = lot.tool_lot.tt if tt is None else tt
            is_active = (
                effective_tt > 0
                if is_limited_item(item) and effective_tt is not None
                else lot.is_active
            )
            await self._repository.update_tool_lot(
                lot=lot,
                tier=lot.tool_lot.tier if tier is None else tier,
                tt=effective_tt,
                is_active=is_active,
            )
            return lot

    async def create_transaction_lot(
        self,
        *,
        user_id: UUID,
        session_line: SessionLine,
        lot_id: UUID | None = None,
        kind: LotKind,
        quantity: int,
        tt: Decimal | None,
        tier: int | None = None,
    ) -> Lot:
        """Create the lot produced by a BUY session line in its open transaction."""

        if kind is LotKind.TOOL and quantity != 1:
            raise UnprocessingError("Tool quantity must be 1")
        if kind is LotKind.TOOL and tt is None:
            raise UnprocessingError("tt is required for tools")
        return await self._repository.create(
            user_id=user_id,
            session_line=session_line,
            lot_id=lot_id,
            kind=kind.value,
            quantity=quantity,
            tt=tt if kind is LotKind.TOOL else None,
            tier=tier if kind is LotKind.TOOL else None,
            final_valuation=tt if tt is not None else Decimal(0),
        )


    async def _get_stackable_lot(
        self, *, user_id: UUID, lot_id: UUID
    ) -> Lot:
        """Load an owned lot and verify that its item is stackable."""

        lot = await self._repository.get_origin_with_item(
            user_id=user_id,
            lot_id=lot_id,
        )
        if lot is None:
            raise AppError(404, "Lot not found")
        if lot.origin is None or lot.origin.item is None:
            raise AppError(404, "Item not found")

        stackable = await self._item_service.is_item_stackable(
            item_id=lot.origin.item.id
        )
        if stackable is False:
            raise UnprocessingError("Item is not stackable")
        if stackable is None:
            raise AppError(404, "Item not found")
        return lot

    async def reserve_quantity(
        self, *, user_id: UUID, lot_id: UUID, quantity: int
    ) -> Lot:
        """Reserve available quantity from an owned stackable lot.

        ``qty`` is unchanged and ``reserved`` increases by ``quantity``.
        Quantity cannot exceed the currently available stock. A zero quantity
        is a no-op and returns the lot without updating it.
        """

        if quantity < 0:
            raise UnprocessingError("Reservation quantity cannot be negative")

        async with self._session.begin():
            lot = await self._get_stackable_lot(
                user_id=user_id,
                lot_id=lot_id,
            )
            if quantity == 0:
                return lot
            available_quantity = lot.qty - lot.reserved
            if available_quantity < quantity:
                raise UnprocessingError("Insufficient quantity available to reserve")

            return await self._repository.update_quantities(
                lot=lot,
                quantity=lot.qty,
                reserved=lot.reserved + quantity,
                is_active=lot.is_active,
            )

    async def reserve_for_sale(
        self, *, lots: list[tuple[Lot, int]]
    ) -> None:
        """Reserve sale quantities without changing lot stock.

        The caller must already own the surrounding database transaction and
        provide lots locked for update. Each reservation increases ``reserved``
        while preserving ``qty`` and ``is_active``.
        """

        for lot, quantity in lots:
            if quantity < 1:
                raise UnprocessingError("Reservation quantity must be positive")
            if lot.qty - lot.reserved < quantity:
                raise UnprocessingError("Insufficient quantity available to reserve")
            
            await self._repository.update_quantities(
                lot=lot,
                quantity=lot.qty,
                reserved=lot.reserved + quantity,
                is_active=lot.is_active,
            )

    async def reserve_unstackable_for_sale(self, *, lot: Lot) -> None:
        """Reserve one unstackable lot without consuming its stock quantity."""

        if lot.qty != 1 or lot.reserved != 0:
            raise UnprocessingError("Unstackable lot is not available to reserve")
        
        await self._repository.update_quantities(
            lot=lot,
            quantity=lot.qty,
            reserved=1,
            is_active=lot.is_active,
        )

    async def adjust_consumption_reservation(self, *, lot: Lot, delta: int) -> None:
        """Change the reservation on a locked lot without consuming inventory."""

        reserved = lot.reserved + delta
        if not lot.is_active or not 0 <= reserved <= lot.qty:
            raise UnprocessingError("Invalid lot reservation quantity")
        await self._repository.update_quantities(
            lot=lot, quantity=lot.qty, reserved=reserved, is_active=lot.is_active,
        )

    async def settle_consumption_reservation(self, *, lot: Lot, quantity: int) -> None:
        """Debit an existing consumption reservation on a locked lot."""

        if not 0 < quantity <= lot.reserved:
            raise UnprocessingError("Insufficient reserved quantity")
        remaining_quantity = lot.qty - quantity
        await self._repository.update_quantities(
            lot=lot, quantity=remaining_quantity, reserved=lot.reserved - quantity,
            is_active=remaining_quantity > 0,
        )

    async def consume_for_consumption(
        self, *, lots: list[tuple[Lot, int]]
    ) -> None:
        """Consume available material quantities from locked FIFO lots."""

        for lot, quantity in lots:
            if quantity < 1:
                raise UnprocessingError("Consumption quantity must be positive")
            if lot.qty - lot.reserved < quantity:
                raise UnprocessingError("Insufficient quantity available to consume")
            remaining_quantity = lot.qty - quantity
            await self._repository.update_quantities(
                lot=lot,
                quantity=remaining_quantity,
                reserved=lot.reserved,
                is_active=remaining_quantity > 0,
            )

    async def get_lot_by_id(
        self, *, user_id: UUID, lot_id: UUID
    ) -> Lot:
        """Load an owned lot by ID with a row lock for settlement."""

        lot = await self._repository.get_origin_with_item(
            user_id=user_id, lot_id=lot_id
        )
        if lot is None:
            raise AppError(404, "Lot not found")
        return lot

    async def settle_sale_lot(
        self, *, lot: Lot, quantity: int, sold: bool, gain: Decimal | None = None
    ) -> None:
        """Settle or release a sale reservation on one locked lot.

        SOLD reduces ``qty`` by the reserved line quantity, including tools.
        Tool lots may therefore transition from ``qty = 1`` to ``qty = 0``.
        RETURNED and CANCELLED leave stock untouched. All transitions release
        only this transaction's reservation. A supplied gain is added to the
        valuation only when the lot's item is stackable.
        """

        if quantity < 1 or lot.reserved < quantity:
            raise UnprocessingError("Lot reservation is no longer available")
        if sold and gain is not None:
            if lot.origin is None or lot.origin.item is None:
                raise AppError(404, "Item not found")
            stackable = await self._item_service.is_item_stackable(item_id=lot.origin.item.id)
            if stackable is None:
                raise AppError(404, "Item not found")
            if stackable:
                await self._distribute_sale_gain(lot=lot, gain=gain, ancestors=set())
        remaining_quantity = lot.qty - quantity if sold else lot.qty
        await self._repository.update_quantities(
            lot=lot,
            quantity=remaining_quantity,
            reserved=lot.reserved - quantity,
            is_active=lot.is_active if not sold else remaining_quantity > 0,
        )

    async def _distribute_sale_gain(
        self, *, lot: Lot, gain: Decimal, ancestors: set[UUID]
    ) -> None:
        """Add gain to an original lot, traversing refinement inputs by consumed TT.

        Input quantities and item TT must be positive; missing inputs or cycles
        reject settlement so no partial valuation is committed.
        """

        if lot.id in ancestors:
            raise UnprocessingError("Cyclic refinement lot origin")
        await self._repository.update_final_valuation(
            lot=lot, final_valuation=lot.final_valuation + gain
        )
        if lot.type != LotType.REFINING:
            return
        if lot.origin is None:
            raise UnprocessingError("Refinement lot has no origin")
        inputs = await self._repository.get_refinement_inputs(
            user_id=lot.user_id, session_id=lot.origin.session_id
        )
        weighted_inputs: list[tuple[Lot, Decimal]] = []
        for source, quantity in inputs:
            item = source.origin.item if source.origin is not None else None
            tt = item.economy.tt if item is not None and item.economy is not None else None
            if quantity is None or quantity <= 0 or tt is None or tt <= 0:
                raise UnprocessingError("Refinement input has no positive quantity or TT")
            weighted_inputs.append((source, tt * quantity))
        total_tt = sum((tt for _, tt in weighted_inputs), Decimal(0))
        if total_tt <= 0:
            raise UnprocessingError("Refinement has no material input TT")
        for source, tt in weighted_inputs:
            await self._distribute_sale_gain(
                lot=source, gain=gain * tt / total_tt, ancestors=ancestors | {lot.id}
            )

    async def consume_reserved_quantity(
        self, *, user_id: UUID, lot_id: UUID, quantity: int
    ) -> Lot:
        """Consume reserved quantity from an owned stackable lot.

        Both ``qty`` and ``reserved`` decrease by ``quantity``. The requested
        quantity cannot exceed the lot's reservation. A zero quantity is a
        no-op and returns the lot without updating it.
        """

        if quantity < 0:
            raise UnprocessingError("Consumption quantity cannot be negative")

        async with self._session.begin():
            lot = await self._get_stackable_lot(
                user_id=user_id,
                lot_id=lot_id,
            )
            if quantity == 0:
                return lot
            if lot.reserved < quantity:
                raise UnprocessingError("Insufficient reserved quantity")

            remaining_quantity = lot.qty - quantity
            remaining_reserved = lot.reserved - quantity
            return await self._repository.update_quantities(
                lot=lot,
                quantity=remaining_quantity,
                reserved=remaining_reserved,
                is_active=not (remaining_quantity == 0 and remaining_reserved == 0),
            )


def get_lot_service(session: AsyncSession) -> LotService:
    """Build a lot service with its domain service dependencies."""

    return LotService(
        session=session,
        repository=LotRepository(session),
        item_service=get_item_service(session),
        session_line_service=get_session_line_service(session),
    )

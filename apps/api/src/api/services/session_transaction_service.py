"""Business operations for named transaction sessions."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError, UnprocessingError
from api.db import transaction_scope
from api.db.models import (
    LotKind,
    Session,
    SessionTransaction,
    SessionTransactionStatus,
    SessionTransactionType,
    SessionTransactionTypeDetail,
)
from api.db.repositories import SessionTransactionRepository
from api.entities import is_limited_item
from api.schemas import RunningTransactionLotResponse, RunningTransactionResponse

from .item_service import ItemService, get_item_service
from .lot_service import LotService, get_lot_service
from .material_service import MaterialService, get_material_service


class SessionTransactionService:
    """Create validated BUY transaction sessions without exposing session IDs."""

    def __init__(
        self,
        session: AsyncSession,
        repository: SessionTransactionRepository,
        item_service: ItemService,
        lot_service: LotService,
        material_service: MaterialService | None = None,
    ) -> None:
        self._session = session
        self._repository = repository
        self._item_service = item_service
        self._lot_service = lot_service
        self._material_service = material_service

    async def get_sales_status_totals(self, *, user_id: UUID) -> dict[str, Decimal]:
        """Calculate running margins and returned fees for transaction-lot sales."""
        totals = {"running": Decimal(0), "returned": Decimal(0)}
        transaction_sell_sessions = (
            await self._lot_service.get_transaction_origin_sell_session_ids(
                user_id=user_id
            )
        )
        amounts = await self._repository.get_amount_totals(
            user_id=user_id,
            transaction_origin_sell_session_ids=transaction_sell_sessions,
        )
        for kind, status, tt, fee, ttc in amounts:
            if kind is not SessionTransactionType.SELL:
                continue

            if status is SessionTransactionStatus.RUNNING:
                totals["running"] += ttc - fee - tt
            elif status is SessionTransactionStatus.RETURNED:
                totals["returned"] -= fee
        return totals

    async def adjust_stackable_stock(
        self, *, user_id: UUID, item_id: UUID, quantity: int, expected_quantity: int
    ) -> Session | None:
        """Correct an owned stock total using a zero-gain transaction."""
        if quantity < 0:
            raise UnprocessingError("Quantity cannot be negative")
        async with transaction_scope(self._session):
            total, reserved = await self._lot_service.lock_stock_quantities(
                user_id=user_id, item_id=item_id
            )
            if total != expected_quantity:
                raise UnprocessingError("Stock has changed; refresh and try again")
            if total <= 0:
                raise UnprocessingError("Item has no owned stock")
            if quantity < reserved:
                raise UnprocessingError("Quantity cannot be below reserved stock")
            delta = quantity - total
            if delta == 0:
                return None
            item = await self._item_service.get_item_with_economy(item_id=item_id)
            if item is None or item.economy is None or item.economy.tt is None:
                raise UnprocessingError("Item has no TT value")
            tt = item.economy.tt * abs(delta)
            if delta > 0:
                material = await self._item_service.is_item_material(item_id=item_id)
                return await self.create_buy_stackable(
                    user_id=user_id, item_id=item_id, quantity=delta,
                    kind="material" if material else "enhancer", fee=Decimal(0),
                    ttc=tt, type_detail=SessionTransactionTypeDetail.ADJUSTMENT,
                )
            return await self.create_sell_stackable(
                user_id=user_id, item_id=item_id, quantity=-delta, tt=tt,
                ttc=tt, fee=Decimal(0), type_detail=SessionTransactionTypeDetail.ADJUSTMENT,
                sold=True,
            )

    async def create_buy_stackable(
        self,
        *,
        user_id: UUID,
        quantity: int,
        item_id: UUID,
        kind: str,
        fee: Decimal | None,
        ttc: Decimal,
        type_detail: SessionTransactionTypeDetail,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
        lot_id: UUID | None = None,
    ) -> Session:
        """Create a stackable BUY with optional session timestamps."""

        if quantity < 1:
            raise UnprocessingError("Quantity must be at least 1")
        stackable = await self._item_service.is_item_stackable(item_id=item_id)
        if stackable is None:
            raise AppError(404, "Item not found")
        if not stackable:
            raise UnprocessingError("Item is not stackable")
        
        item = await self._item_service.get_item_with_economy(item_id=item_id)
        if item is None:
            raise AppError(404, "Item not found")
        if item.economy is None or item.economy.tt is None:
            raise UnprocessingError("Item has no TT value")
        
        tt = item.economy.tt * quantity
        
        async with transaction_scope(self._session):
            transaction_session, line = await self._repository.create_buy(
                user_id=user_id, item_id=item_id, lot_id=None, quantity=quantity,
                tt=tt, fee=fee, ttc=ttc, type_detail=type_detail,
                started_at=started_at, ended_at=ended_at,
            )
            await self._lot_service.create_transaction_lot(
                user_id=user_id,
                session_line=line,
                kind=LotKind(kind.upper()),
                quantity=quantity,
                tt=tt,
                lot_id=lot_id,
            )
            return transaction_session

    async def create_buy_unstackable(
        self,
        *,
        user_id: UUID,
        item_id: UUID,
        kind: str,
        tt: Decimal,
        fee: Decimal | None,
        ttc: Decimal,
        type_detail: SessionTransactionTypeDetail,
        purchase_quantity: int = 1,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
        lot_id: UUID | None = None,
    ) -> Session:
        """Create non-stackable BUY sessions with optional timestamps."""

        if purchase_quantity < 1:
            raise UnprocessingError("Purchase quantity must be at least 1")
        if lot_id is not None and purchase_quantity != 1:
            raise UnprocessingError("One imported lot ID requires a purchase quantity of one")

        stackable = await self._item_service.is_item_stackable(item_id=item_id)
        if stackable is None:
            raise AppError(404, "Item not found")
        if stackable:
            raise UnprocessingError("Item is stackable")

        tier = 0 if await self._item_service.is_item_tierable(item_id=item_id) else None

        async with transaction_scope(self._session):
            transaction_session: Session | None = None
            for _ in range(purchase_quantity):
                transaction_session, line = await self._repository.create_buy(
                    user_id=user_id, item_id=item_id, lot_id=None, quantity=1,
                    tt=tt, fee=fee, ttc=ttc, type_detail=type_detail,
                    started_at=started_at, ended_at=ended_at,
                )
                lot_kwargs = {
                    "user_id": user_id,
                    "session_line": line,
                    "kind": LotKind(kind.upper()),
                    "quantity": 1,
                    "tt": tt,
                }
                if tier is not None:
                    lot_kwargs["tier"] = tier
                if lot_id is not None:
                    lot_kwargs["lot_id"] = lot_id
                await self._lot_service.create_transaction_lot(**lot_kwargs)
            if transaction_session is None:
                raise RuntimeError("No unstackable purchase session was created")
            return transaction_session

    async def create_sell_stackable(
        self,
        *,
        user_id: UUID,
        item_id: UUID,
        quantity: int,
        tt: Decimal,
        ttc: Decimal,
        type_detail: SessionTransactionTypeDetail | None = None,
        fee: Decimal | None = None,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
        sold: bool = False,
    ) -> Session:
        """Create a timestamped stackable SELL from active owned lots in FIFO order.

        The sale is accepted when active available lots have at least the
        requested quantity. One
        consumed session line is persisted per source lot so every lot used by
        the sale remains identifiable.
        """

        if type_detail is SessionTransactionTypeDetail.EXISTING_STOCK:
            raise UnprocessingError("Existing stock cannot be used for a sale")

        if quantity < 1:
            raise UnprocessingError("Quantity must be at least 1")
        stackable = await self._item_service.is_item_stackable(item_id=item_id)
        if stackable is None:
            raise AppError(404, "Item not found")
        if not stackable:
            raise UnprocessingError("Item is not stackable")

        async with transaction_scope(self._session):
            _item, lots, total_quantity = await self._lot_service.get_fifo_lots(
                user_id=user_id, item_id=item_id
            )
            if total_quantity < quantity:
                raise UnprocessingError("Insufficient active quantity available to sell")

            allocations = await self._lot_service.allocate_fifo_quantity(
                lots=lots, quantity=quantity
            )
            lines: list[dict[str, object]] = []
            for lot, reserved_quantity in allocations:
                lines.append(
                    {
                        "lot_id": lot.id,
                        "quantity": reserved_quantity,
                    }
                )
            await self._lot_service.reserve_for_sale(lots=allocations)
            transaction_session, _lines = await self._repository.create_sell(
                user_id=user_id, lines=lines, tt=tt, fee=fee, ttc=ttc,
                type_detail=type_detail or SessionTransactionTypeDetail.AUCTION,
                started_at=started_at, ended_at=ended_at,
            )
            if sold:
                await self.patch_status(
                    user_id=user_id, session_id=transaction_session.id,
                    status=SessionTransactionStatus.SOLDED,
                )
            return transaction_session

    async def create_sell_unstackable(
        self,
        *,
        user_id: UUID,
        lot_id: UUID,
        tt: Decimal,
        ttc: Decimal,
        type_detail: SessionTransactionTypeDetail | None = None,
        fee: Decimal | None = None,
        started_at: datetime | None = None,
        ended_at: datetime | None = None,
    ) -> Session:
        """Create a timestamped SELL for one owned active unstackable lot.

        The lot must represent exactly one item. The sale TT cannot exceed the
        catalogue TT value; limited tools also require a positive TT. Optional
        session timestamps default to the database's current-time behavior.
        """

        if type_detail is SessionTransactionTypeDetail.EXISTING_STOCK:
            raise UnprocessingError("Existing stock cannot be used for a sale")

        async with transaction_scope(self._session):
            lot = await self._lot_service.get_unstackable_lot(
                user_id=user_id, lot_id=lot_id
            )
            if not lot.is_active or lot.qty != 1:
                raise UnprocessingError("Only one active unstackable lot can be sold")
            origin = getattr(lot, "origin", None)
            if origin is None or origin.item is None:
                raise AppError(404, "Item not found")
            item = await self._item_service.get_item_with_economy(
                item_id=origin.item.id
            )
            if item is None or item.economy is None or item.economy.tt is None:
                raise UnprocessingError("Item has no TT value")
            if tt > item.economy.tt:
                raise UnprocessingError("TT cannot exceed the item's base TT value")
            if is_limited_item(origin.item) and tt <= 0:
                raise UnprocessingError("TT must be greater than 0 for a limited lot")

            await self._lot_service.reserve_unstackable_for_sale(lot=lot)
            transaction_session, _lines = await self._repository.create_sell(
                user_id=user_id,
                lines=[{"lot_id": lot_id, "quantity": 1}],
                type_detail=type_detail or SessionTransactionTypeDetail.AUCTION,
                tt=tt,
                fee=fee,
                ttc=ttc,
                started_at=started_at,
                ended_at=ended_at,
            )
            return transaction_session

    async def create_consumed_material(
        self,
        *,
        user_id: UUID,
        item_id: UUID,
        quantity: int,
    ) -> Session:
        """Consume FIFO material stock with zero fee and TTC equal to TT."""

        if quantity < 1:
            raise UnprocessingError("Quantity must be at least 1")
        if self._material_service is not None:
            material_item = await self._material_service.get_by_id(item_id)
            if material_item is None:
                raise AppError(404, "Item not found")
        else:
            material = await self._item_service.is_item_material(item_id=item_id)
            if material is None:
                raise AppError(404, "Item not found")
            if not material:
                raise UnprocessingError("Only material items can be consumed")

        item = await self._item_service.get_item_with_economy(item_id=item_id)
        if item is None:
            raise AppError(404, "Item not found")
        if item.economy is None or item.economy.tt is None:
            raise UnprocessingError("Item has no TT value")
        async with transaction_scope(self._session):
            _item, lots, total_quantity = await self._lot_service.get_fifo_lots(
                user_id=user_id, item_id=item_id
            )
            if total_quantity < quantity:
                raise UnprocessingError("Insufficient active quantity available to consume")

            allocations = await self._lot_service.allocate_fifo_quantity(
                lots=lots, quantity=quantity
            )
            lines = [
                {"lot_id": lot.id, "quantity": consumed_quantity}
                for lot, consumed_quantity in allocations
            ]
            await self._lot_service.consume_for_consumption(lots=allocations)
            transaction_session, _lines = await self._repository.create_consumed(
                user_id=user_id,
                lines=lines,
                tt=item.economy.tt * quantity,
                fee=Decimal(0),
                ttc=item.economy.tt * quantity,
            )
            return transaction_session

    async def get_transaction_by_id(
        self, *, user_id: UUID, session_id: UUID
    ) -> SessionTransaction:
        """Return an owned transaction by its session identifier."""

        transaction = await self._repository.get_transaction_by_id(
            session_id=session_id, user_id=user_id
        )
        if transaction is None:
            raise AppError(404, "Transaction not found")
        return transaction

    async def get_running_transactions(
        self, *, user_id: UUID
    ) -> list[RunningTransactionResponse]:
        """Return running SELL transactions grouped as rows for the manager UI."""

        transactions = await self._repository.get_running_transactions(user_id=user_id)
        responses: list[RunningTransactionResponse] = []
        for transaction in transactions:
            lines = transaction.session.lines
            first_line = lines[0] if lines else None
            lot = first_line.lot if first_line is not None else None
            origin = lot.origin if lot is not None else None
            item = origin.item if origin is not None else None
            if item is None:
                continue
            responses.append(
                RunningTransactionResponse(
                    session_id=transaction.session_id,
                    type=transaction.type.value,
                    status=transaction.status.value,
                    kind="tool" if lot is not None and lot.tool_lot is not None else "resource",
                    item=item,
                    quantity=sum(line.quantity or 0 for line in lines),
                    lots=[
                        RunningTransactionLotResponse(
                            lot_id=line.lot_id,
                            quantity=line.quantity or 0,
                        )
                        for line in lines
                        if line.lot_id is not None
                    ],
                    created_at=(
                        transaction.session.started_at.date()
                        if transaction.session.started_at is not None
                        else None
                    ),
                    tt=transaction.tt,
                    fee=transaction.fee,
                    ttc=transaction.ttc,
                )
            )
        return responses

    async def patch_status(
        self,
        *,
        user_id: UUID,
        session_id: UUID,
        status: SessionTransactionStatus,
    ) -> SessionTransaction:
        """Patch the status of an owned RUNNING SELL transaction.

        SOLD consumes each line's reserved quantity and distributes the net
        gain across stackable lots. RETURNED releases the reservation
        without changing stock, while CANCELLED does the same and remains
        identifiable for exclusion from future fee and price statistics.
        """

        async with transaction_scope(self._session):
            transaction = await self.get_transaction_by_id(
                user_id=user_id, session_id=session_id
            )
            if transaction.type is not SessionTransactionType.SELL:
                raise UnprocessingError("Only SELL transactions can change status")
            if transaction.status is not SessionTransactionStatus.RUNNING:
                raise UnprocessingError("Only RUNNING transactions can change status")

            if status is SessionTransactionStatus.RUNNING:
                return transaction

            lines = transaction.session.lines
            if any(line.lot_id is None or not line.quantity or line.quantity < 0 for line in lines):
                raise UnprocessingError("SELL transaction line has no lot reservation")
            total_quantity = sum(line.quantity for line in lines)
            if not total_quantity:
                raise UnprocessingError("SELL transaction has no lot reservation")
            gain = (
                transaction.ttc - (transaction.fee or Decimal(0)) - transaction.tt
                if status is SessionTransactionStatus.SOLDED
                else None
            )

            for line in lines:
                lot = await self._lot_service.get_lot_by_id(
                    user_id=user_id, lot_id=line.lot_id
                )
                await self._lot_service.settle_sale_lot(
                    lot=lot,
                    quantity=line.quantity,
                    sold=status is SessionTransactionStatus.SOLDED,
                    gain=gain * line.quantity / total_quantity if gain is not None else None,
                )

            await self._repository.patch_status(
                transaction=transaction, status=status
            )
            return transaction


def get_session_transaction_service(session: AsyncSession) -> SessionTransactionService:
    """Build a transaction-session service with its domain dependencies."""

    return SessionTransactionService(
        session=session,
        repository=SessionTransactionRepository(session),
        item_service=get_item_service(session),
        lot_service=get_lot_service(session),
        material_service=get_material_service(session),
    )

"""Persistence operations for inventory lots."""

from collections.abc import Collection
from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import (
    Economy,
    EnhancerLot,
    Item,
    Lot,
    LotType,
    MaterialLot,
    Material,
    Enhancer,
    Session,
    SessionLine,
    SessionLineType,
    SessionTransaction,
    SessionTransactionType,
    ToolLot,
)


class LotRepository:
    """Persist inventory lots and their database-specific relationships."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def get_purchase_amounts(
        self, *, user_id: UUID, lot_ids: Collection[UUID]
    ) -> list[tuple[UUID, Decimal, Decimal]]:
        """Retrieve original BUY amounts for the requested owned lots."""
        if not lot_ids:
            return []
        statement = (
            select(Lot.id, SessionTransaction.tt, SessionTransaction.ttc)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .join(SessionTransaction, SessionTransaction.session_id == SessionLine.session_id)
            .where(
                Lot.user_id == user_id,
                Lot.id.in_(lot_ids),
                SessionTransaction.type == SessionTransactionType.BUY,
            )
        )
        return list((await self._session.execute(statement)).tuples().all())

    async def get_transaction_origin_sell_session_ids(
        self, *, user_id: UUID
    ) -> list[UUID]:
        """Return sell sessions whose consumed lots all have transaction origins."""

        has_transaction_lot = (
            select(1)
            .select_from(SessionLine)
            .join(Lot, Lot.id == SessionLine.lot_id)
            .where(
                SessionLine.session_id == SessionTransaction.session_id,
                SessionLine.type == SessionLineType.CONSUMED,
                Lot.user_id == user_id,
                Lot.type == LotType.TRANSACTION,
            )
            .exists()
        )
        has_non_transaction_lot = (
            select(1)
            .select_from(SessionLine)
            .outerjoin(Lot, Lot.id == SessionLine.lot_id)
            .where(
                SessionLine.session_id == SessionTransaction.session_id,
                SessionLine.type == SessionLineType.CONSUMED,
                or_(
                    SessionLine.lot_id.is_(None),
                    Lot.user_id != user_id,
                    Lot.type != LotType.TRANSACTION,
                ),
            )
            .exists()
        )
        statement = (
            select(SessionTransaction.session_id)
            .join(Session, Session.id == SessionTransaction.session_id)
            .where(
                Session.user_id == user_id,
                SessionTransaction.type == SessionTransactionType.SELL,
                has_transaction_lot,
                ~has_non_transaction_lot,
            )
        )
        return list((await self._session.scalars(statement)).all())

    async def get_transaction_lot_profit(self, *, user_id: UUID) -> Decimal:
        """Sum realized gain across transaction lots from their original TT basis."""

        statement = (
            select(
                func.coalesce(
                    func.sum(
                        Lot.final_valuation
                        - SessionLine.quantity * Economy.tt
                        - (
                            SessionTransaction.ttc
                            - func.coalesce(SessionTransaction.fee, 0)
                            - SessionTransaction.tt
                        )
                    ),
                    0,
                )
            )
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .join(Session, Session.id == SessionLine.session_id)
            .join(
                SessionTransaction,
                SessionTransaction.session_id == SessionLine.session_id,
            )
            .join(Economy, Economy.item_id == SessionLine.item_id)
            .where(
                Lot.user_id == user_id,
                Lot.type == LotType.TRANSACTION,
                Session.user_id == user_id,
                SessionLine.type == SessionLineType.PRODUCED,
                SessionTransaction.type == SessionTransactionType.BUY,
                SessionLine.quantity.is_not(None),
                Economy.tt.is_not(None),
            )
        )
        return (await self._session.scalar(statement)) or Decimal(0)

    async def create(
        self,
        *,
        user_id: UUID,
        session_line: SessionLine,
        lot_id: UUID | None = None,
        kind: str,
        quantity: int,
        tt: Decimal | None,
        tier: int | None = None,
        final_valuation: Decimal = Decimal(0),
        lot_type: LotType = LotType.TRANSACTION,
    ) -> Lot:
        """Persist the base lot and exactly one specialized lot row.

        The caller must already have validated the session line and the
        domain-specific payload rules. This method only performs persistence;
        the surrounding service transaction commits both inserts atomically.
        """

        lot = Lot(
            id=lot_id,
            user_id=user_id,
            type=lot_type,
            origin_id=session_line.id,
            qty=quantity,
            final_valuation=final_valuation,
            is_active=True,
        )
        self._session.add(lot)
        await self._session.flush()

        if kind == "TOOL":
            self._session.add(
                ToolLot(lot_id=lot.id, tier=tier, tt=tt, is_default=False)
            )
        elif kind == "ENHANCER":
            self._session.add(EnhancerLot(lot_id=lot.id))
        else:
            self._session.add(MaterialLot(lot_id=lot.id))

        await self._session.flush()
        return lot

    async def get_origin_with_item(
        self, *, user_id: UUID, lot_id: UUID
    ) -> Lot | None:
        """Load an owned lot with its origin item while locking the lot row.

        The row lock makes the quantity and reservation checks performed by the
        service safe when concurrent operations target the same lot.
        """

        statement = (
            select(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .options(
                joinedload(Lot.origin).joinedload(SessionLine.item).options(
                    joinedload(Item.enhancer), joinedload(Item.economy)
                ),
                joinedload(Lot.tool_lot),
            )
            .where(Lot.id == lot_id, Lot.user_id == user_id)
            .with_for_update(of=Lot)
            .execution_options(populate_existing=True)
        )
        return await self._session.scalar(statement)

    async def get_unstackable_lot(
        self, *, user_id: UUID, lot_id: UUID
    ) -> Lot | None:
        """Lock and refresh an owned tool lot with its catalogue roles and economy."""

        statement = (
            select(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .options(
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.finder),
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.excavator),
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.refiner),
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.economy),
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.finder_amplifier),
                joinedload(Lot.tool_lot),
                joinedload(Lot.material_lot),
                joinedload(Lot.enhancer_lot),
            )
            .where(Lot.id == lot_id, Lot.user_id == user_id)
            .with_for_update(of=Lot)
            .execution_options(populate_existing=True)
        )
        return await self._session.scalar(statement)

    async def update_tool_lot(
        self, *, lot: Lot, tier: int | None, tt: Decimal | None, is_active: bool
    ) -> Lot:
        """Persist validated tool attributes and active state."""

        if lot.tool_lot is not None:
            lot.tool_lot.tier = tier
            lot.tool_lot.tt = tt
        lot.is_active = is_active
        await self._session.flush()
        return lot

    async def get_tool_lot_for_default(
        self, *, user_id: UUID, lot_id: UUID
    ) -> Lot | None:
        """Lock and load an owned tool lot with eligible catalogue details."""

        statement = (
            select(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .options(
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.finder),
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.excavator),
                joinedload(Lot.origin)
                .joinedload(SessionLine.item)
                .joinedload(Item.refiner),
                joinedload(Lot.tool_lot),
            )
            .where(Lot.id == lot_id, Lot.user_id == user_id)
            .with_for_update(of=Lot)
        )
        lot = await self._session.scalar(statement)
        return lot

    async def get_unstackable_lots_for_item(
        self, *, user_id: UUID, item_id: UUID
    ) -> list[Lot]:
        """Load active, available tool lots for one catalogue item."""

        return await self.get_unstackable_lots_for_items(
            user_id=user_id, item_ids=[item_id]
        )

    async def get_unstackable_lots_for_items(
        self, *, user_id: UUID, item_ids: Collection[UUID]
    ) -> list[Lot]:
        """Load the user's available tool lots for the requested catalogue items."""

        if not item_ids:
            return []
        statement = (
            select(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .join(ToolLot, ToolLot.lot_id == Lot.id)
            .options(
                joinedload(Lot.origin).joinedload(SessionLine.item).joinedload(Item.economy),
                joinedload(Lot.tool_lot),
            )
            .where(
                Lot.user_id == user_id,
                SessionLine.item_id.in_(item_ids),
                Lot.is_active.is_(True),
                Lot.qty - Lot.reserved > 0,
            )
            .order_by(Lot.created_at.asc(), Lot.id.asc())
        )
        result = await self._session.scalars(statement)
        return list(result.unique().all())

    async def set_default_tool_lot(self, *, lot: Lot) -> Lot:
        """Persist the default flag on a validated, locked tool lot."""

        if lot.tool_lot is None:
            return lot
        lot.tool_lot.is_default = True
        await self._session.flush()
        return lot



    async def update_final_valuation(self, *, lot: Lot, final_valuation: Decimal) -> Lot:
        """Persist the supplied valuation on a locked lot and return it."""

        lot.final_valuation = final_valuation
        await self._session.flush()
        return lot

    async def get_produced_valuations_by_session(
        self, *, user_id: UUID, session_ids: Collection[UUID]
    ) -> dict[UUID, Decimal]:
        """Sum owned lots' final valuations by the session that produced them."""

        if not session_ids:
            return {}
        statement = (
            select(SessionLine.session_id, func.sum(Lot.final_valuation))
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .join(Session, Session.id == SessionLine.session_id)
            .where(
                Lot.user_id == user_id,
                Session.user_id == user_id,
                SessionLine.type == SessionLineType.PRODUCED,
                SessionLine.session_id.in_(session_ids),
            )
            .group_by(SessionLine.session_id)
        )
        return dict((await self._session.execute(statement)).all())

    async def get_refinement_inputs(
        self, *, user_id: UUID, session_id: UUID
    ) -> list[tuple[Lot, int | None]]:
        """Lock material lots consumed by an owned refinement and load their item TT."""

        statement = (
            select(Lot, SessionLine.quantity)
            .join(SessionLine, SessionLine.lot_id == Lot.id)
            .join(MaterialLot, MaterialLot.lot_id == Lot.id)
            .join(Session, Session.id == SessionLine.session_id)
            .options(joinedload(Lot.origin).joinedload(SessionLine.item).joinedload(Item.economy))
            .where(
                Session.id == session_id, Session.user_id == user_id,
                Lot.user_id == user_id, SessionLine.type == SessionLineType.CONSUMED,
            )
            .order_by(Lot.id)
            .with_for_update(of=Lot)
        )
        return list((await self._session.execute(statement)).all())

    async def update_quantities(
        self, *, lot: Lot, quantity: int, reserved: int, is_active: bool
    ) -> Lot:
        """Persist validated lot quantities and active state.

        The service supplies the validated values; this method only applies
        them to the tracked entity and flushes the change in the caller's
        transaction.
        """

        lot.qty = quantity
        lot.reserved = reserved
        lot.is_active = is_active
        await self._session.flush()
        return lot

    async def get_fifo_lots_for_item(
        self, *, user_id: UUID, item_id: UUID, lock: bool = True
    ) -> tuple[Item | None, list[Lot], int]:
        """Lock and refresh FIFO stock and load its item with enhancer details and economy."""

        item = await self._session.scalar(
            select(Item)
            .options(joinedload(Item.enhancer), joinedload(Item.economy))
            .where(Item.id == item_id)
        )
        if item is None:
            return None, [], 0

        origin_item = joinedload(Lot.origin).joinedload(SessionLine.item)
        statement = (
            self._available_lots_statement(user_id=user_id, item_id=item_id)
            .options(
                joinedload(Lot.origin).joinedload(SessionLine.session),
                origin_item.options(joinedload(Item.enhancer), joinedload(Item.economy)),
            )
            .order_by(Lot.created_at.asc(), Lot.id.asc())
            .execution_options(populate_existing=True)
        )
        if lock:
            statement = statement.with_for_update(of=Lot)
        result = await self._session.scalars(statement)
        lots = list(result.unique().all())
        return item, lots, sum(lot.qty - lot.reserved for lot in lots)

    def _available_lots_statement(self, *, user_id: UUID, item_id: UUID):
        """Build the shared query for active lots with available quantity."""

        return (
            select(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .join(Session, Session.id == SessionLine.session_id)
            .join(Item, Item.id == SessionLine.item_id)
            .where(
                Lot.user_id == user_id,
                Item.id == item_id,
                Lot.is_active.is_(True),
                Lot.qty - Lot.reserved > 0,
            )
        )

    async def get_owned_stackables(self, *, user_id: UUID) -> list[tuple[UUID, str, int | None]]:
        """List catalogue stackables with a positive owned stock, including reservations."""
        statement = (
            select(Item.id, Item.name, Item.img_id)
            .join(SessionLine, SessionLine.item_id == Item.id)
            .join(Lot, Lot.origin_id == SessionLine.id)
            .outerjoin(Material, Material.item_id == Item.id)
            .outerjoin(Enhancer, Enhancer.item_id == Item.id)
            .where(
                Lot.user_id == user_id, Lot.is_active.is_(True), Lot.qty > 0,
                (Material.item_id.is_not(None) | Enhancer.item_id.is_not(None)),
            )
            .distinct()
            .order_by(Item.name)
        )
        return list((await self._session.execute(statement)).tuples().all())

    async def lock_stock_lots(self, *, user_id: UUID, item_id: UUID) -> list[Lot]:
        """Lock all active lots, including fully reserved lots."""
        statement = (
            select(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .where(Lot.user_id == user_id, SessionLine.item_id == item_id, Lot.is_active.is_(True))
            .order_by(Lot.created_at, Lot.id)
            .with_for_update(of=Lot)
            .execution_options(populate_existing=True)
        )
        return list((await self._session.scalars(statement)).all())

    async def get_stock_quantities(
        self, *, user_id: UUID, item_id: UUID
    ) -> tuple[int, int]:
        """Aggregate all active owned lots, including fully reserved ones."""

        statement = (
            select(func.coalesce(func.sum(Lot.qty), 0), func.coalesce(func.sum(Lot.reserved), 0))
            .select_from(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .where(
                Lot.user_id == user_id,
                SessionLine.item_id == item_id,
                Lot.is_active.is_(True),
            )
        )
        total, reserved = (await self._session.execute(statement)).one()
        return int(total), int(reserved)

    async def get_available_quantity_for_item(
        self, *, user_id: UUID, item_id: UUID
    ) -> int:
        """Return one item's active, unreserved quantity without loading lots."""

        statement = self._available_lots_statement(
            user_id=user_id,
            item_id=item_id,
        ).with_only_columns(
            func.coalesce(func.sum(Lot.qty - Lot.reserved), 0),
            maintain_column_froms=True,
        )
        return int(await self._session.scalar(statement) or 0)

    async def get_total_quantities(
        self, *, user_id: UUID, item_ids: Collection[UUID]
    ) -> dict[UUID, int]:
        """Return owned active quantities, including reserved units, by item."""

        if not item_ids:
            return {}
        statement = (
            select(SessionLine.item_id, func.sum(Lot.qty))
            .select_from(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .where(
                Lot.user_id == user_id,
                SessionLine.item_id.in_(item_ids),
                Lot.is_active.is_(True),
            )
            .group_by(SessionLine.item_id)
        )
        rows = (await self._session.execute(statement)).all()
        return {item_id: int(quantity) for item_id, quantity in rows if item_id is not None}

    async def get_available_quantities(
        self, *, user_id: UUID, item_ids: Collection[UUID]
    ) -> dict[UUID, int]:
        """Return active, unreserved quantities grouped by requested item IDs."""

        if not item_ids:
            return {}
        statement = (
            select(SessionLine.item_id, func.sum(Lot.qty - Lot.reserved))
            .select_from(Lot)
            .join(SessionLine, SessionLine.id == Lot.origin_id)
            .where(
                Lot.user_id == user_id,
                SessionLine.item_id.in_(item_ids),
                SessionLine.item_id.is_not(None),
                Lot.is_active.is_(True),
                Lot.qty - Lot.reserved > 0,
            )
            .group_by(SessionLine.item_id)
        )
        rows = (await self._session.execute(statement)).all()
        return {
            item_id: int(quantity)
            for item_id, quantity in rows
            if item_id is not None
        }



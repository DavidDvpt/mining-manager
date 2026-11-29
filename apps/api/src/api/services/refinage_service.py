"""Transactional refinement operations."""

from contextlib import asynccontextmanager
from datetime import date
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.core.exceptions import AppError, UnprocessingError
from api.db.models import (
    Item, Lot, LotType, Material, MaterialLot, RefinageRecipe, Session, SessionLine,
    SessionLineDecay, SessionLineType, SessionRefinage, ToolLot,
)
from api.db.repositories.refinage_recipe_repository import RefinageRecipeRepository
from api.services.lot_service import get_lot_service


@asynccontextmanager
async def _transaction_scope(session: AsyncSession):
    """Open a transaction or nested savepoint for refinement."""

    transaction = session.begin_nested() if session.in_transaction() else session.begin()
    async with transaction:
        yield


class RefinageService:
    """Validate and persist stock refinements atomically."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the request-scoped database session."""

        self._session = session

    async def create_stock_refinement(self, *, user_id: UUID, recipe_id: UUID, refiner_lot_id: UUID, quantity: int) -> tuple[Session, SessionLine, Decimal]:
        """Consume FIFO material lots, debit refiner TT, and create the result lot."""

        if quantity < 1:
            raise UnprocessingError("Refinement quantity must be positive")
        async with _transaction_scope(self._session):
            recipe = await self._session.scalar(
                select(RefinageRecipe).options(
                    joinedload(RefinageRecipe.result_material).joinedload(Material.item).joinedload(Item.economy),
                ).where(RefinageRecipe.id == recipe_id)
            )
            if recipe is None:
                raise AppError(404, "Refinage recipe not found")
            lot_service = get_lot_service(self._session)
            refiner = await lot_service.get_unstackable_lot(user_id=user_id, lot_id=refiner_lot_id)
            if refiner.tool_lot is None or refiner.origin is None or refiner.origin.item is None or refiner.origin.item.refiner is None:
                raise AppError(404, "Refiner lot not found")
            decay_value = refiner.origin.item.economy.decay if refiner.origin.item.economy else None
            if decay_value is None:
                raise UnprocessingError("Refiner has no decay value")
            decay = decay_value * quantity
            current_tt = refiner.tool_lot.tt
            if refiner.origin.item.refiner.use_per_minute is not None and current_tt is not None and decay > current_tt:
                raise UnprocessingError("Refiner TT insufficient")
            allocations: list[tuple[Lot, int]] = []
            requirements = (await self._session.scalars(select(RefinageRecipe).where(RefinageRecipe.result == recipe.result))).all()
            for requirement in requirements:
                needed = requirement.quantity * quantity
                _item, lots, stock = await lot_service.get_fifo_lots(user_id=user_id, item_id=requirement.origin)
                if stock < needed:
                    raise UnprocessingError("One of the required resources is insufficient")
                allocations.extend(await lot_service.allocate_fifo_quantity(lots=lots, quantity=needed))
            await lot_service.consume_for_consumption(lots=allocations)
            result_item = recipe.result_material.item
            if result_item is None or result_item.economy is None or result_item.economy.tt is None:
                raise UnprocessingError("Result item has no TT value")
            session = Session(user_id=user_id, started_at=date.today())
            self._session.add(session)
            await self._session.flush()
            self._session.add(SessionRefinage(session=session, refinage_recipe_id=recipe.id, clic=quantity))
            for lot, used in allocations:
                self._session.add(SessionLine(session=session, type=SessionLineType.CONSUMED, lot_id=lot.id, quantity=used))
            refiner_line = SessionLine(session=session, type=SessionLineType.CONSUMED, lot_id=refiner.id, quantity=1, decay=SessionLineDecay(decay_ttc=decay))
            self._session.add(refiner_line)
            if current_tt is not None:
                refiner.tool_lot.tt = max(Decimal(0), current_tt - decay)
            produced = SessionLine(session=session, item_id=result_item.id, type=SessionLineType.PRODUCED, quantity=quantity, item=result_item)
            self._session.add(produced)
            await self._session.flush()
            produced_lot = Lot(user_id=user_id, type=LotType.REFINING, origin_id=str(produced.id), qty=quantity, final_valuation=result_item.economy.tt * quantity, is_active=True)
            self._session.add(produced_lot)
            await self._session.flush()
            self._session.add(MaterialLot(lot_id=produced_lot.id))
            await self._session.flush()
            return session, produced, decay


def get_refinage_service(session: AsyncSession) -> RefinageService:
    """Build the refinement service for a request-scoped session."""

    return RefinageService(session)

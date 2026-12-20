"""Transactional refinement operations."""

from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError, UnprocessingError
from api.db import transaction_scope
from api.db.models import Lot, LotKind, LotType, Session, SessionLine
from api.db.repositories.refinage_recipe_repository import RefinageRecipeRepository
from api.db.repositories.refinage_repository import RefinageRepository
from api.services.lot_service import get_lot_service
from api.services.refinage_recipe_service import RefinageRecipeService
from api.services.refiner_service import get_refiner_service
from api.services.session_line_service import get_session_line_service


class RefinageService:
    """Orchestrate recipe execution for inventory or mining."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the request-scoped database session."""

        self._session = session
        self._recipes = RefinageRecipeService(RefinageRecipeRepository(session))
        self._refinage = RefinageRepository(session)

    async def get_cost_ttc(self, *, user_id: UUID) -> Decimal:
        """Return the user's total refining decay cost as a positive amount."""
        return await self._refinage.get_total_decay(user_id=user_id)

    @staticmethod
    def _calculate_decay(decay_value: Decimal | None, quantity: int) -> Decimal:
        """Return catalogue decay for the click count, rejecting an unknown decay."""

        if decay_value is None:
            raise UnprocessingError("Refiner has no decay value")
        return decay_value * quantity

    async def create_mining_refinement(
        self, *, user_id: UUID, recipe_id: UUID, refiner_lot_id: UUID,
        mining_session_id: UUID, source_line_id: UUID, quantity: int,
    ) -> tuple[Session, SessionLine, Decimal]:
        """Refine the open session's loot and debit the selected refiner lot."""

        if quantity < 1:
            raise UnprocessingError("Refinement quantity must be positive")
        async with transaction_scope(self._session):
            recipe = await self._recipes.get_recipe(recipe_id)
            lot_service = get_lot_service(self._session)
            refiner_lot = await get_refiner_service(self._session, lot_service).get_owned_lot(
                user_id=user_id, lot_id=refiner_lot_id
            )
            item = refiner_lot.origin.item
            decay = self._calculate_decay(item.economy.decay if item.economy else None, quantity)

            requirements: dict[UUID, int] = {}
            for requirement in await self._recipes.get_requirements(recipe):
                if requirement.quantity <= 0:
                    raise UnprocessingError("Refinement ingredients must have positive quantities")
                requirements[requirement.origin] = (
                    requirements.get(requirement.origin, 0) + requirement.quantity * quantity
                )
            result, allocations = await get_session_line_service(self._session).refine_mining_lines(
                session_id=mining_session_id, user_id=user_id, source_line_id=source_line_id,
                origin_id=recipe.origin, requirements=requirements,
                result_item=recipe.result_item, quantity=quantity,
            )
            await lot_service.consume_tool_decay(user_id=user_id, lot_id=refiner_lot.id, decay=decay)
            await self._refinage.create_mining_session(
                user_id=user_id, recipe_id=recipe.id, quantity=quantity,
                allocations=allocations, refiner_lot_id=refiner_lot.id,
                decay=decay, result_line=result,
            )
            return result.session, result, decay

    async def create_stock_refinement(
        self, *, user_id: UUID, recipe_id: UUID, refiner_lot_id: UUID, quantity: int
    ) -> tuple[Session, SessionLine, Decimal]:
        """Consume FIFO material lots, debit refiner TT, and create the result lot."""

        if quantity < 1:
            raise UnprocessingError("Refinement quantity must be positive")
        async with transaction_scope(self._session):
            recipe = await self._recipes.get_recipe(recipe_id)
            lot_service = get_lot_service(self._session)
            refiner_lot = await lot_service.get_unstackable_lot(
                user_id=user_id, lot_id=refiner_lot_id
            )
            item = refiner_lot.origin.item if refiner_lot.origin is not None else None
            if item is None or item.refiner is None:
                raise AppError(404, "Refiner lot not found")
            decay_value = item.economy.decay if item.economy else None
            decay = self._calculate_decay(decay_value, quantity)
            allocations: list[tuple[Lot, int]] = []
            consumed_tt = Decimal(0)
            for requirement in await self._recipes.get_requirements(recipe):
                needed = requirement.quantity * quantity
                ingredient, lots, stock = await lot_service.get_fifo_lots(
                    user_id=user_id, item_id=requirement.origin
                )
                if stock < needed:
                    raise UnprocessingError("One of the required resources is insufficient")
                if ingredient.economy is None or ingredient.economy.tt is None:
                    raise UnprocessingError("A required resource has no TT value")
                consumed_tt += ingredient.economy.tt * needed
                allocations.extend(
                    await lot_service.allocate_fifo_quantity(lots=lots, quantity=needed)
                )

            result_item = recipe.result_material.item
            if result_item is None or result_item.economy is None or result_item.economy.tt is None:
                raise UnprocessingError("Result item has no TT value")
            if consumed_tt != result_item.economy.tt * quantity:
                raise UnprocessingError("This recipe does not preserve the resource TT")

            await lot_service.consume_for_consumption(lots=allocations)

            session, produced = await self._refinage.create_stock_session(
                user_id=user_id,
                recipe_id=recipe.id,
                quantity=quantity,
                result_item=result_item,
                refiner_lot_id=refiner_lot.id,
                decay=decay,
                allocations=allocations,
            )
            await lot_service.consume_tool_decay(
                user_id=user_id, lot_id=refiner_lot.id, decay=decay
            )
            await lot_service.create_lot(
                user_id=user_id,
                kind=LotKind.MATERIAL,
                session_line_id=produced.id,
                quantity=quantity,
                tt=None,
                final_valuation=result_item.economy.tt * quantity,
                lot_type=LotType.REFINING,
            )
            return session, produced, decay


def get_refinage_service(session: AsyncSession) -> RefinageService:
    """Build the refinement service for a request-scoped session."""

    return RefinageService(session)

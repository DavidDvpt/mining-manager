"""Business operations for enhancer catalogue data."""

from collections.abc import Collection
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError
from api.db.models import Enhancer, Item
from api.db.repositories import EnhancerRepository

from .catalogue_service import CatalogueService
from .lot_service import LotService, get_lot_service


class EnhancerService(CatalogueService[Enhancer]):
    """Provide enhancer catalogue use cases."""

    catalogue_name = "enhancer"

    async def get_items(self, item_ids: Collection[UUID]) -> dict[UUID, Item]:
        """Return catalogue enhancer items keyed by ID, including unpriced items."""

        return await self._repository.get_items(item_ids)

    async def get_stock_by_type_socket(
        self, *, user_id: UUID, enhancer_type: str, socket: int
    ) -> int:
        """Return stock for enhancers matching the requested type and socket."""

        if self._lot_service is None:
            raise RuntimeError("LotService is required for enhancer stock queries")
        item_ids = await self._repository.get_item_ids_by_type_socket(
            enhancer_type=enhancer_type,
            socket=socket,
        )
        quantities = await self._lot_service.get_available_quantities(
            user_id=user_id,
            item_ids=item_ids,
        )
        return sum(quantities.values())

    def validate_item(self, item: Item) -> Item:
        """Confirm that an ORM item belongs to the enhancer catalogue."""

        if item.enhancer is None:
            raise AppError(404, "Enhancer item not found")
        return item


def get_enhancer_service(
    session: AsyncSession, lot_service: LotService | None = None
) -> EnhancerService:
    """Build an enhancer service with optional lot-stock orchestration."""

    return EnhancerService(
        EnhancerRepository(session),
        lot_service=lot_service or get_lot_service(session),
    )

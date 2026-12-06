"""Business operations for material catalogue data."""

import logging
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import Material
from api.db.repositories import MaterialRepository, RefinageRecipeRepository
from api.entities import ItemEntity

from .refinage_recipe_service import RefinageRecipeService

logger = logging.getLogger(__name__)


class MaterialService:
    """Provide material catalogue use cases."""

    def __init__(
        self,
        repository: MaterialRepository,
        recipe_service: RefinageRecipeService,
    ) -> None:
        """Store the material repository and recipe service used for catalogue reads."""
        self._repository = repository
        self._recipe_service = recipe_service

    async def get_all(self) -> list[ItemEntity[Material]]:
        """Return materials annotated with recipe availability in one batched query."""
        logger.debug("material.get_all.start")
        items = await self._repository.get_all()
        origins = await self._recipe_service.list_origin_ids()
        for item in items:
            setattr(item.details, "refinable", item.id in origins)
        logger.debug("material.get_all.success count=%d", len(items))
        return items

    async def get_by_id(self, item_id: UUID) -> ItemEntity[Material] | None:
        """Return a material with its recipe availability, or None if absent."""
        logger.debug("material.get_by_id.start item_id=%s", item_id)
        item = await self._repository.get_by_id(item_id)
        if item is not None:
            setattr(
                item.details,
                "refinable",
                await self._recipe_service.exists_by_origin(item_id),
            )
        logger.debug(
            "material.get_by_id.%s item_id=%s",
            "success" if item else "not_found",
            item_id,
        )
        return item


def get_material_service(session: AsyncSession) -> MaterialService:
    """Build the material service and its recipe dependency for one session."""

    return MaterialService(
        MaterialRepository(session),
        RefinageRecipeService(RefinageRecipeRepository(session)),
    )

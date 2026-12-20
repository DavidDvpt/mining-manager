"""Business operations for authenticated user storage."""

from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.repositories import MaterialTypeRepository

from .material_type_service import MaterialTypeService
from .lot_service import LotService, get_lot_service
from .material_service import MaterialService, get_material_service


class StorageService:
    """Provide storage inventory use cases."""

    def __init__(
        self,
        lot_service: LotService,
        material_service: MaterialService,
        material_type_service: MaterialTypeService,
    ) -> None:
        """Store services used to identify materials and query their stock."""

        self._lot_service = lot_service
        self._material_service = material_service
        self._material_type_service = material_type_service

    async def get_material_stock_valuation(
        self, *, user_id: UUID
    ) -> list[dict[str, UUID | str | Decimal | int]]:
        """Value owned material stock at catalogue TT, grouped by material type."""
        materials = await self._material_service.get_all()
        categories = await self._material_type_service.get_all()
        quantities = await self._lot_service.get_total_quantities(
            user_id=user_id, item_ids={material.id for material in materials}
        )
        names = {category.id: category.name for category in categories}
        totals = {category.id: Decimal(0) for category in categories}
        category_quantities = {category.id: 0 for category in categories}
        for material in materials:
            category = material.details.material_type
            quantity = quantities.get(material.id, 0)
            names[category.id] = category.name
            category_quantities[category.id] = (
                category_quantities.get(category.id, 0) + quantity
            )
            totals[category.id] = totals.get(category.id, Decimal(0)) + (
                (material.economy.tt or Decimal(0)) * quantity
            )
        return [
            {
                "id": category_id,
                "name": names[category_id],
                "quantity": category_quantities[category_id],
                "tt": totals[category_id],
            }
            for category_id in sorted(totals, key=lambda identifier: names[identifier])
        ]

    async def get_material_stock(self, *, user_id: UUID) -> dict[UUID, int]:
        """Return available quantities for catalogue items typed as materials.

        Material membership comes from MaterialService. Lot filtering,
        ownership, and aggregation remain generic responsibilities of LotService.
        """

        materials = await self._material_service.get_all()
        return await self._lot_service.get_available_quantities(
            user_id=user_id,
            item_ids={material.id for material in materials},
        )

    async def get_material_stock_for_item(
        self, *, user_id: UUID, material_id: UUID
    ) -> dict[UUID, int]:
        """Return one material's available stock in the compact API format."""

        material = await self._material_service.get_by_id(material_id)
        if material is None:
            return {}
        quantity = await self._lot_service.get_available_quantity(
            user_id=user_id,
            item_id=material.id,
        )
        return {material.id: quantity}


def get_storage_service(session: AsyncSession) -> StorageService:
    """Build storage orchestration with the existing catalogue and lot services."""

    return StorageService(
        lot_service=get_lot_service(session),
        material_service=get_material_service(session),
        material_type_service=MaterialTypeService(MaterialTypeRepository(session)),
    )

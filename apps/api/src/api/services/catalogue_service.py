"""Shared business operations for catalogue item types."""

import logging
from typing import Generic, TypeVar
from uuid import UUID

from api.entities.lot_valuation import LotValuation
from api.core.exceptions import AppError, UnprocessingError
from api.db.models import Lot
from api.db.repositories.catalogue_repository import CatalogueRepository
from api.entities import ItemEntity

from .lot_service import LotService

TDetails = TypeVar("TDetails")

logger = logging.getLogger(__name__)


class CatalogueService(Generic[TDetails]):
    """Provide read-only catalogue use cases shared by item types."""

    catalogue_name: str = "catalogue"

    def __init__(
        self,
        repository: CatalogueRepository[TDetails],
        lot_service: LotService | None = None,
    ) -> None:
        """Store the catalogue repository and optional lot orchestrator."""

        self._repository = repository
        self._lot_service = lot_service

    async def get_all(self) -> list[ItemEntity[TDetails]]:
        """Return all catalogue items of this type."""

        logger.debug("%s.get_all.start", self.catalogue_name)
        items = await self._repository.get_all()
        logger.debug("%s.get_all.success count=%d", self.catalogue_name, len(items))
        return items

    async def get_by_id(self, item_id: UUID) -> ItemEntity[TDetails] | None:
        """Return one catalogue item of this type by item identifier."""

        logger.debug("%s.get_by_id.start item_id=%s", self.catalogue_name, item_id)
        item = await self._repository.get_by_id(item_id)
        logger.debug(
            "%s.get_by_id.%s item_id=%s",
            self.catalogue_name,
            "success" if item is not None else "not_found",
            item_id,
        )
        return item

    async def get_stock(self, *, user_id: UUID) -> dict[UUID, int]:
        """Return available stock for all catalogue items of this type."""

        if self._lot_service is None:
            raise RuntimeError(
                f"LotService is required for {self.catalogue_name} stock queries"
            )
        items = await self.get_all()
        return await self._lot_service.get_available_quantities(
            user_id=user_id,
            item_ids=[item.id for item in items],
        )


class ToolCatalogueService(CatalogueService[TDetails]):
    """Provide catalogue and inventory use cases shared by tool item types."""

    tool_attr: str
    tool_not_found_message: str
    tool_required_message: str

    async def get_available_lots(
        self, *, user_id: UUID
    ) -> dict[UUID, list[tuple[Lot, ItemEntity[TDetails]]]]:
        """Group the user's available lots by active tool model with catalogue data."""

        if self._lot_service is None:
            raise RuntimeError(
                f"LotService is required for {self.catalogue_name} lot queries"
            )
        items = {
            item.id: item
            for item in await self.get_all()
            if item.is_active is not False
        }
        lots = await self._lot_service.get_unstackable_lots_for_items(
            user_id=user_id, item_ids=items.keys()
        )
        inventory: dict[UUID, list[tuple[Lot, ItemEntity[TDetails]]]] = {}
        for lot in lots:
            item = items.get(lot.origin.item_id) if lot.origin is not None else None
            if item is not None:
                inventory.setdefault(item.id, []).append((lot, item))
        return inventory

    async def get_lot_purchase_valuations(
        self, *, user_id: UUID, lot_ids: list[UUID]
    ) -> dict[UUID, LotValuation]:
        """Get original purchase amounts for the tool inventory."""
        if self._lot_service is None:
            raise RuntimeError(f"LotService is required for {self.catalogue_name} lot queries")
        return await self._lot_service.get_purchase_valuations(user_id=user_id, lot_ids=lot_ids)

    async def get_owned_lot(self, *, user_id: UUID, lot_id: UUID) -> Lot:
        """Return an owned lot after confirming that it matches this tool type."""

        if self._lot_service is None:
            raise RuntimeError(
                f"LotService is required for {self.catalogue_name} lot queries"
            )
        lot = await self._lot_service.get_unstackable_lot(
            user_id=user_id, lot_id=lot_id
        )
        if lot.origin is None or lot.origin.item is None:
            raise AppError(404, self.tool_not_found_message)
        if getattr(lot.origin.item, self.tool_attr) is None:
            raise UnprocessingError(self.tool_required_message)
        return lot

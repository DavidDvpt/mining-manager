"""Persistence queries for enhancer items."""

from collections.abc import Collection
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import joinedload

from api.db.models import Enhancer, Item

from .catalogue_repository import CatalogueRepository


class EnhancerRepository(CatalogueRepository[Enhancer]):
    """Load enhancer items with their economy and details."""

    relationship_attr = "enhancer"

    async def get_items(self, item_ids: Collection[UUID]) -> dict[UUID, Item]:
        """Load selected enhancer items with their roles and any available economy data."""

        if not item_ids:
            return {}
        statement = (
            select(Item)
            .options(joinedload(Item.enhancer, innerjoin=True), joinedload(Item.economy))
            .where(Item.id.in_(item_ids))
        )
        return {item.id: item for item in await self._session.scalars(statement)}

    async def get_item_ids_by_type_socket(
        self, *, enhancer_type: str, socket: int
    ) -> list[UUID]:
        """Return catalogue item IDs for an enhancer type and socket."""

        statement = select(Enhancer.item_id).where(
            Enhancer.type == enhancer_type,
            Enhancer.socket == socket,
        )
        result = await self._session.scalars(statement)
        return list(result.all())

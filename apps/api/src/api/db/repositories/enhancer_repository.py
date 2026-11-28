"""Persistence queries for enhancer items."""

from collections.abc import Collection
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import Enhancer, Item
from api.entities import ItemEntity, build_item_entity


class EnhancerRepository:
    """Load enhancer items with their economy and details."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    def _query(self):
        return select(Item).options(
            joinedload(Item.economy, innerjoin=True),
            joinedload(Item.enhancer, innerjoin=True),
        ).order_by(Item.name)

    async def get_all(self) -> list[ItemEntity[Enhancer]]:
        result = await self._session.scalars(self._query())
        return [build_item_entity(item, item.enhancer) for item in result.all()]

    async def get_by_id(self, item_id: UUID) -> ItemEntity[Enhancer] | None:
        result = await self._session.scalars(self._query().where(Item.id == item_id))
        item = result.first()
        return build_item_entity(item, item.enhancer) if item is not None else None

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

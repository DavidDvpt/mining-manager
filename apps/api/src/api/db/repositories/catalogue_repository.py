"""Shared persistence queries for catalogue item types."""

from typing import Generic, TypeVar
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import Item
from api.entities import ItemEntity, build_item_entity

TDetails = TypeVar("TDetails")


class CatalogueRepository(Generic[TDetails]):
    """Load catalogue items sharing one type-specific relationship."""

    relationship_attr: str

    def __init__(self, session: AsyncSession) -> None:
        """Store the request-scoped database session."""

        self._session = session

    def _query(self):
        """Build the catalogue aggregate query with economy and type details."""

        return (
            select(Item)
            .options(
                joinedload(Item.economy, innerjoin=True),
                joinedload(getattr(Item, self.relationship_attr), innerjoin=True),
            )
            .order_by(Item.name)
        )

    async def get_all(self) -> list[ItemEntity[TDetails]]:
        """Return all catalogue items with their type details loaded."""

        result = await self._session.scalars(self._query())
        return [
            build_item_entity(item, getattr(item, self.relationship_attr))
            for item in result.all()
        ]

    async def get_by_id(self, item_id: UUID) -> ItemEntity[TDetails] | None:
        """Return one catalogue item by its shared item identifier."""

        result = await self._session.scalars(self._query().where(Item.id == item_id))
        item = result.first()
        if item is None:
            return None
        return build_item_entity(item, getattr(item, self.relationship_attr))

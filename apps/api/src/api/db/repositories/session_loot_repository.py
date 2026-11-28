"""Persistence queries for mining loot."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import Item, SessionLoot


class SessionLootRepository:
    """Load catalogue items that are available as mining loot."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def list_items(self, *, types: list[str]) -> list[tuple[Item, SessionLoot]]:
        """Return distinct items matching the requested acquisition types with economy."""
        result = await self._session.execute(
            select(Item, SessionLoot).join(SessionLoot, SessionLoot.resource_id == Item.id)
            .options(joinedload(Item.economy))
            .where(SessionLoot.type.in_(types)).distinct().order_by(Item.name)
        )
        return list(result.all())

    async def get_item(self, *, item_id: UUID) -> Item | None:
        """Return an item referenced by the mining-loot catalogue."""

        statement = (
            select(Item)
            .join(SessionLoot, SessionLoot.resource_id == Item.id)
            .where(Item.id == item_id)
            .limit(1)
        )
        return await self._session.scalar(statement)

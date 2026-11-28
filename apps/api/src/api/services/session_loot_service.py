"""Business operations for mining loot."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import Item, SessionLoot
from api.db.repositories import SessionLootRepository


class SessionLootService:
    """Provide access to items allowed as mining loot."""

    def __init__(self, repository: SessionLootRepository) -> None:
        self._repository = repository

    async def list_items(self, *, search_type: str) -> list[tuple[Item, str]]:
        """Return distinct mining items matching E, O or both, plus pick-ups."""
        types = list(search_type) + ["PICK_UP"]
        rows = await self._repository.list_items(types=types)
        grouped = {}
        for item, loot in rows:
            if item.id not in grouped:
                grouped[item.id] = (item, set())
            grouped[item.id][1].add(loot.type.value)
        return [(item, "/".join(sorted(kinds))) for item, kinds in grouped.values()]

    async def get_item(self, *, item_id: UUID) -> Item | None:
        """Return a catalogue item if mining loot references it."""

        return await self._repository.get_item(item_id=item_id)


def get_session_loot_service(session: AsyncSession) -> SessionLootService:
    """Build a mining-loot service for the current database session."""

    return SessionLootService(SessionLootRepository(session))

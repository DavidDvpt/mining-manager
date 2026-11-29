"""Persistence queries for refinage recipes."""

from uuid import UUID

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import Material, RefinageRecipe


class RefinageRecipeRepository:
    """Load refinage recipes from the database."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the database session used by recipe queries."""

        self._session = session

    async def get_by_origin(self, origin_id: UUID) -> list[RefinageRecipe]:
        """Return all recipes that consume the given origin material."""

        result = await self._session.scalars(
            select(RefinageRecipe)
            .options(joinedload(RefinageRecipe.result_material).joinedload(Material.item))
            .where(RefinageRecipe.origin == origin_id)
            .order_by(RefinageRecipe.result)
        )
        return list(result.all())

    async def exists_by_origin(self, origin_id: UUID) -> bool:
        """Return whether at least one recipe consumes the given material."""

        return bool(await self._session.scalar(select(exists().where(RefinageRecipe.origin == origin_id))))

    async def list_origin_ids(self) -> set[UUID]:
        """Return distinct material identifiers used as recipe origins."""

        result = await self._session.scalars(select(RefinageRecipe.origin).distinct())
        return set(result.all())

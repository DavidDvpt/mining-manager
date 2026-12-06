"""Persistence queries for refinage recipes."""

from uuid import UUID

from sqlalchemy import exists, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from api.db.models import Item, Material, RefinageRecipe


class RefinageRecipeRepository:
    """Load refinage recipes from the database."""

    def __init__(self, session: AsyncSession) -> None:
        """Store the database session used by recipe queries."""

        self._session = session

    async def get_by_id(self, recipe_id: UUID) -> RefinageRecipe | None:
        """Load a recipe with the result item's economy."""

        return await self._session.scalar(
            select(RefinageRecipe)
            .options(
                joinedload(RefinageRecipe.result_material)
                .joinedload(Material.item)
                .joinedload(Item.economy)
            )
            .where(RefinageRecipe.id == recipe_id)
        )

    async def get_requirements(self, result_id: UUID) -> list[RefinageRecipe]:
        """Return all ingredient rows defining a single result."""

        return list((await self._session.scalars(
            select(RefinageRecipe).where(RefinageRecipe.result == result_id)
        )).all())

    async def get_by_origin(self, origin_id: UUID) -> list[RefinageRecipe]:
        """Return all recipes that consume the given origin material."""

        result = await self._session.scalars(
            select(RefinageRecipe)
            .options(
                joinedload(RefinageRecipe.result_material).joinedload(Material.item),
            )
            .where(RefinageRecipe.origin == origin_id)
            .order_by(RefinageRecipe.result)
        )
        recipes = list(result.all())
        if recipes:
            result_ids = [recipe.result for recipe in recipes]
            rows = await self._session.scalars(
                select(RefinageRecipe).where(RefinageRecipe.result.in_(result_ids))
            )
            requirements = list(rows.all())
            for recipe in recipes:
                recipe.result_requirements = [
                    row for row in requirements if row.result == recipe.result
                ]
        return recipes

    async def exists_by_origin(self, origin_id: UUID) -> bool:
        """Return whether at least one recipe consumes the given material."""

        statement = select(exists().where(RefinageRecipe.origin == origin_id))
        return bool(await self._session.scalar(statement))

    async def list_origin_ids(self) -> set[UUID]:
        """Return distinct material identifiers used as recipe origins."""

        result = await self._session.scalars(select(RefinageRecipe.origin).distinct())
        return set(result.all())

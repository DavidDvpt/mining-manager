"""Business operations for refinage recipes."""

from uuid import UUID

from api.core.exceptions import AppError
from api.db.models import RefinageRecipe
from api.db.repositories import RefinageRecipeRepository


class RefinageRecipeService:
    """Provide refinage recipe use cases."""

    def __init__(self, repository: RefinageRecipeRepository) -> None:
        """Store the repository used by recipe use cases."""

        self._repository = repository

    async def get_by_origin(self, origin_id: UUID) -> list[RefinageRecipe]:
        """Return every recipe using the requested origin material."""

        return await self._repository.get_by_origin(origin_id)

    async def get_recipe(self, recipe_id: UUID) -> RefinageRecipe:
        """Return a known recipe with its result economy or raise a missing-recipe error."""

        recipe = await self._repository.get_by_id(recipe_id)
        if recipe is None:
            raise AppError(404, "Refinage recipe not found")
        return recipe

    async def get_requirements(self, recipe: RefinageRecipe) -> list[RefinageRecipe]:
        """Return the ingredient rows for the recipe's result."""

        return await self._repository.get_requirements(recipe.result)

    async def exists_by_origin(self, origin_id: UUID) -> bool:
        """Return whether the material is an origin in any recipe."""

        return await self._repository.exists_by_origin(origin_id)

    async def list_origin_ids(self) -> set[UUID]:
        """Return the identifiers of all materials that can be refined."""

        return await self._repository.list_origin_ids()

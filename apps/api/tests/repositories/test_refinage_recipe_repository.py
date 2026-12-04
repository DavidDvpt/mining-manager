from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

from api.db.repositories import RefinageRecipeRepository


async def test_get_by_origin_returns_matching_recipes():
    """Return origin recipes and attach recipes sharing each result material."""

    origin_id = uuid4()
    result_id = uuid4()
    recipe = MagicMock()
    recipe.result = result_id
    requirement = MagicMock()
    requirement.result = result_id

    session = MagicMock()
    session.scalars = AsyncMock(
        side_effect=[
            MagicMock(all=MagicMock(return_value=[recipe])),
            MagicMock(all=MagicMock(return_value=[requirement])),
        ]
    )

    returned = await RefinageRecipeRepository(session).get_by_origin(origin_id)

    assert returned == [recipe]
    assert recipe.result_requirements == [requirement]
    session.scalars.assert_awaited()

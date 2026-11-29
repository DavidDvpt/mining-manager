"""Tests for recipe availability on material catalogue entries."""

from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from api.services.material_service import MaterialService


@pytest.mark.asyncio
async def test_materials_are_annotated_from_batched_recipe_origins():
    """Only materials appearing in the recipe origins are refinable."""

    refinable = SimpleNamespace(id=uuid4(), details=SimpleNamespace())
    other = SimpleNamespace(id=uuid4(), details=SimpleNamespace())
    repository = SimpleNamespace(get_all=AsyncMock(return_value=[refinable, other]))
    recipes = SimpleNamespace(list_origin_ids=AsyncMock(return_value={refinable.id}))

    result = await MaterialService(repository, recipes).get_all()

    assert [item.details.refinable for item in result] == [True, False]
    recipes.list_origin_ids.assert_awaited_once()


@pytest.mark.asyncio
@pytest.mark.parametrize("available", [True, False])
async def test_single_material_is_annotated_from_recipe_service(available):
    """A single material reflects the recipe service's existence result."""

    item = SimpleNamespace(id=uuid4(), details=SimpleNamespace())
    repository = SimpleNamespace(get_by_id=AsyncMock(return_value=item))
    recipes = SimpleNamespace(exists_by_origin=AsyncMock(return_value=available))

    result = await MaterialService(repository, recipes).get_by_id(item.id)

    assert result.details.refinable is available
    recipes.exists_by_origin.assert_awaited_once_with(item.id)

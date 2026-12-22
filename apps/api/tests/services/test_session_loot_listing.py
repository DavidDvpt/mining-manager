"""Tests for the owned mining loot listing."""

from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from api.services.session_line_service import SessionLineService
from api.services.session_loot_service import SessionLootService


@pytest.mark.asyncio
async def test_loot_catalogue_delegates_to_its_repository():
    """Return the catalogue items supplied by the owning repository."""
    item = SimpleNamespace(id=uuid4())
    loot = SimpleNamespace(type=SimpleNamespace(value="E"))
    repository = SimpleNamespace(list_items=AsyncMock(return_value=[(item, loot)]))
    assert await SessionLootService(repository).list_items(search_type="E") == [(item, "E")]
    repository.list_items.assert_awaited_once_with(types=["E", "PICK_UP"])


@pytest.mark.asyncio
async def test_produced_listing_checks_ownership_before_reading_lines():
    """Validate the mining session owner and pass that scope to the repository."""
    user_id, session_id = uuid4(), uuid4()
    session_service = SimpleNamespace(get_mining_session_for_user=AsyncMock())
    repository = SimpleNamespace(list_produced_for_user=AsyncMock(return_value=[]))
    recipes = SimpleNamespace(list_origin_ids=AsyncMock())
    service = SessionLineService(repository, session_service, object(), recipes)
    assert await service.list_produced_lines(session_id=session_id, user_id=user_id) == []
    session_service.get_mining_session_for_user.assert_awaited_once_with(
        session_id=session_id, user_id=user_id, for_update=False
    )
    recipes.list_origin_ids.assert_not_awaited()
    repository.list_produced_for_user.assert_awaited_once_with(
        session_id=session_id, user_id=user_id
    )


@pytest.mark.asyncio
async def test_produced_listing_flags_refinable_items_with_one_recipe_query():
    """Tell refinable resources apart without querying recipes for each line."""
    ore, ingot, oil = (SimpleNamespace(item_id=uuid4()) for _ in range(3))
    recipes = SimpleNamespace(
        list_origin_ids=AsyncMock(return_value={ore.item_id, oil.item_id})
    )
    service = SessionLineService(
        SimpleNamespace(list_produced_for_user=AsyncMock(return_value=[ore, ingot, oil])),
        SimpleNamespace(get_mining_session_for_user=AsyncMock()),
        object(),
        recipes,
    )
    assert await service.list_produced_lines(session_id=uuid4(), user_id=uuid4()) == [
        (ore, True), (ingot, False), (oil, True),
    ]
    recipes.list_origin_ids.assert_awaited_once_with()

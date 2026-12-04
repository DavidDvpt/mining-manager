from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from api.services import (
    EnhancerService,
    ExcavatorService,
    FinderAmplifierService,
    FinderService,
    MaterialService,
    RefinerService,
)


def build_service(service_type, repository):
    """Build one catalogue service with the collaborators it requires."""

    if service_type is MaterialService:
        recipe_service = AsyncMock()
        recipe_service.list_origin_ids.return_value = set()
        recipe_service.exists_by_origin.return_value = False
        return service_type(repository, recipe_service)
    return service_type(repository)


def catalogue_item():
    """Build a catalogue item whose details can receive recipe availability."""

    return SimpleNamespace(id=uuid4(), details=SimpleNamespace())


@pytest.mark.parametrize(
    "service_type",
    [
        EnhancerService,
        ExcavatorService,
        FinderAmplifierService,
        FinderService,
        MaterialService,
        RefinerService,
    ],
)
async def test_get_all_delegates_to_repository(service_type):
    repository = AsyncMock()
    expected = [catalogue_item(), catalogue_item()]
    repository.get_all.return_value = expected

    result = await build_service(service_type, repository).get_all()

    assert result == expected
    repository.get_all.assert_awaited_once_with()


@pytest.mark.parametrize(
    "service_type",
    [
        EnhancerService,
        ExcavatorService,
        FinderAmplifierService,
        FinderService,
        MaterialService,
        RefinerService,
    ],
)
@pytest.mark.parametrize("has_item", [True, False])
async def test_get_by_id_delegates_and_returns_repository_result(
    service_type, has_item
):
    repository = AsyncMock()
    expected = catalogue_item() if has_item else None
    repository.get_by_id.return_value = expected
    item_id = uuid4()

    result = await build_service(service_type, repository).get_by_id(item_id)

    assert result is expected
    repository.get_by_id.assert_awaited_once_with(item_id)

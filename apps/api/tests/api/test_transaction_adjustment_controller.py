"""Tests for the inventory adjustment catalogue."""

from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

from api.api.v1 import transaction_controller


async def test_adjustment_items_include_image_id(monkeypatch):
    user_id = uuid4()
    item_id = uuid4()
    service = SimpleNamespace(
        get_owned_stackables=AsyncMock(return_value=[(item_id, "Oil", 123)])
    )
    monkeypatch.setattr(transaction_controller, "get_lot_service", lambda _session: service)

    result = await transaction_controller.get_adjustment_items(
        current_user={"id": user_id}, session=object()
    )

    service.get_owned_stackables.assert_awaited_once_with(user_id=user_id)
    assert result[0].model_dump(by_alias=True) == {
        "id": item_id, "name": "Oil", "imgId": 123,
    }

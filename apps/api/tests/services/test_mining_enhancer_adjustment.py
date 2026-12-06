"""Exercise bounded adjustments to an active enhancer draft."""

from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from api.core.exceptions import UnprocessingError
from api.services.mining_enhancer_draft_service import MiningEnhancerDraftService


@pytest.mark.asyncio
async def test_adjustment_respects_bounds_and_selected_items():
    """Persist valid corrections and reject negative, over-stock and unselected usage."""
    item_id, session_id, user_id = uuid4(), uuid4(), uuid4()
    repository = SimpleNamespace(load=AsyncMock(return_value={item_id: 1}), save=AsyncMock())
    item = SimpleNamespace(enhancer=SimpleNamespace(tool=SimpleNamespace(value='FINDER'), socket=1))
    enhancer = SimpleNamespace(get_items=AsyncMock(return_value={item_id: item}))
    lots = SimpleNamespace(get_available_quantities=AsyncMock(return_value={item_id: 1}))
    service = MiningEnhancerDraftService(repository, enhancer, lots)

    result = await service.increment(
        session_id=session_id,
        user_id=user_id,
        item_id=item_id,
        delta=-1,
    )
    assert result.used == 0
    repository.save.assert_awaited_once_with(session_id, {item_id: 0})
    repository.load.return_value = {item_id: 0}
    with pytest.raises(UnprocessingError):
        await service.increment(
            session_id=session_id,
            user_id=user_id,
            item_id=item_id,
            delta=-1,
        )
    repository.load.return_value = {item_id: 1}
    with pytest.raises(UnprocessingError):
        await service.increment(session_id=session_id, user_id=user_id, item_id=item_id)
    with pytest.raises(UnprocessingError):
        await service.increment(session_id=session_id, user_id=user_id, item_id=uuid4(), delta=-1)

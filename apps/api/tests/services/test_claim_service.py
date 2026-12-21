"""Tests for claim updates and their effect on the session loot."""

from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from api.core.exceptions import UnprocessingError
from api.services import claim_service
from api.services.claim_service import ClaimService


class _Transaction:
    """Stand in for the database transaction scope."""

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_error):
        return False


@pytest.fixture
def context(monkeypatch):
    """Build a claim service whose repository applies updates to one claim."""

    monkeypatch.setattr(claim_service, "transaction_scope", lambda _session: _Transaction())
    claim = SimpleNamespace(
        id=uuid4(), item_id=uuid4(), item=None, qty=0, depleted=False,
        depth=None, latitude=None, longitude=None,
    )

    async def apply(*, claim, values):
        for field, value in values.items():
            setattr(claim, field, value)
        return claim

    repository = SimpleNamespace(
        session=None,
        get_for_user=AsyncMock(return_value=claim),
        create=AsyncMock(return_value=claim),
        update=AsyncMock(side_effect=apply),
    )
    lines = SimpleNamespace(increment_produced_line_for_item=AsyncMock())
    mining_session = SimpleNamespace(ended_at=None)
    service = ClaimService(
        repository,
        SimpleNamespace(get_all=AsyncMock(return_value=[])),
        lines,
        SimpleNamespace(
            get_mining_session_for_user=AsyncMock(return_value=mining_session)
        ),
    )

    async def create():
        return await service.create(
            session_id=uuid4(), user_id=uuid4(),
            values={
                "item_id": claim.item_id, "qty": 0, "is_hof": False, "depth": None,
                "latitude": None, "longitude": None, "is_depleted": False,
            },
        )

    async def update(**values):
        return await service.update(
            claim_id=claim.id, session_id=uuid4(), user_id=uuid4(), values=values
        )

    return SimpleNamespace(
        claim=claim, repository=repository, create=create, update=update,
        mining_session=mining_session,
        increment=lines.increment_produced_line_for_item,
    )


async def test_depletion_feeds_the_loot_only_once(context):
    """Add the quantity on the first depletion and ignore a repeated one."""

    await context.update(qty=5, is_depleted=True)
    await context.update(qty=5, is_depleted=True)

    context.increment.assert_awaited_once()
    assert context.increment.await_args.kwargs["quantity"] == 5
    assert context.repository.get_for_user.await_args_list[0].kwargs["for_update"] is True


async def test_depth_never_changes_the_loot(context):
    """Save the depth of an open then a depleted claim without touching the loot."""

    await context.update(depth=120)
    context.claim.depleted = True
    await context.update(depth=150)

    assert context.claim.depth == 150
    context.increment.assert_not_awaited()


async def test_explicit_null_clears_only_optional_measurements(context):
    """Clear coordinates and depth, but ignore null for mandatory fields."""

    context.claim.qty = 3
    context.claim.latitude = context.claim.longitude = context.claim.depth = 10
    await context.update(qty=None, latitude=None, longitude=None, depth=None)

    assert (context.claim.latitude, context.claim.longitude, context.claim.depth) == (None,) * 3
    assert context.claim.qty == 3


async def test_creation_requires_an_open_session(context):
    """Create a claim while the session is open and refuse it once closed."""

    await context.create()
    context.mining_session.ended_at = datetime.now(timezone.utc)
    with pytest.raises(UnprocessingError, match="closed") as error:
        await context.create()

    assert error.value.status_code == 409
    context.repository.create.assert_awaited_once()

"""Unit coverage for the mining refinement audit record."""

from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock
from types import SimpleNamespace
from uuid import uuid4

import pytest
from pydantic import ValidationError

from api.db.models import SessionLineType
from api.db.repositories.refinage_repository import RefinageRepository
from api.schemas.refinage_schema import CreateMiningRefinageRequest


@pytest.mark.asyncio
async def test_mining_refinement_records_each_ingredient_and_refiner_decay():
    db = MagicMock()
    db.flush = AsyncMock()
    user_id, recipe_id, ore_id, catalyst_id, refiner_lot_id = (uuid4() for _ in range(5))

    session = await RefinageRepository(db).create_mining_session(
        user_id=user_id,
        recipe_id=recipe_id,
        quantity=2,
        allocations=[(SimpleNamespace(id=ore_id), 6), (SimpleNamespace(id=catalyst_id), 2)],
        refiner_lot_id=refiner_lot_id,
        decay=Decimal('0.02'),
        result_line=SimpleNamespace(id=uuid4(), item_id=uuid4()),
    )

    assert session.ended_at is not None
    assert session.refinage.refinage_recipe_id == recipe_id
    assert session.refinage.clic == 2
    assert {(line.refinage.session_line_used_id, line.quantity) for line in session.lines if line.refinage and line.type == SessionLineType.CONSUMED} == {
        (ore_id, 6), (catalyst_id, 2),
    }
    assert [line.type for line in session.lines] == [SessionLineType.CONSUMED] * 3 + [SessionLineType.PRODUCED]
    assert [line.lot_id for line in session.lines] == [None, None, refiner_lot_id, None]
    assert session.lines[-1].quantity == 2
    assert session.lines[-1].refinage.session_line_used_id is not None
    assert session.lines[-2].decay.decay_tt == Decimal('0.02')
    assert db.flush.await_count == 2


def test_mining_refinement_request_requires_a_lot_id():
    data = {
        "scope": "mining",
        "mining_session_id": uuid4(),
        "source_line_id": uuid4(),
        "recipe_id": uuid4(),
        "quantity": 1,
    }
    with pytest.raises(ValidationError, match="refiner_lot_id"):
        CreateMiningRefinageRequest.model_validate({**data, "refiner_item_id": uuid4()})

    lot_id = uuid4()
    request = CreateMiningRefinageRequest.model_validate({**data, "refiner_lot_id": lot_id})
    assert request.refiner_lot_id == lot_id

"""Tests for mining session list financial summaries."""

from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from api.db.models import SessionLineType
from api.services.session_mining_service import SessionMiningService


def _produced_line() -> SimpleNamespace:
    return SimpleNamespace(
        type=SessionLineType.PRODUCED,
        item=SimpleNamespace(economy=SimpleNamespace(tt=Decimal(2))),
        quantity=30,
    )


async def test_list_sessions_uses_closed_lot_valuations():
    """Use final lot valuations for closed gains independently of produced TT."""

    user_id = uuid4()
    finder = SimpleNamespace(
        name="Finder",
        finder=object(),
        finder_amplifier=None,
        enhancer=None,
        economy=None,
        is_untradeable=False,
    )
    line = SimpleNamespace(
        type=SessionLineType.CONSUMED,
        lot=SimpleNamespace(origin=SimpleNamespace(item=finder)),
        decay=SimpleNamespace(decay_ttc=Decimal(10)),
    )
    produced = _produced_line()
    session = SimpleNamespace(
        id=uuid4(),
        ended_at=date(2026, 1, 2),
        mining=SimpleNamespace(probe_cost_tt=Decimal(40), clic=10),
        lines=[line, produced],
    )
    repository = SimpleNamespace(list_for_user=AsyncMock(return_value=[session]))
    lots = SimpleNamespace(
        get_produced_valuations_by_session=AsyncMock(
            return_value={session.id: Decimal(65)}
        )
    )
    service = SessionMiningService(None, repository, lots, None, None, None, None, None)
    service.get_open_session = AsyncMock(return_value=None)

    with patch.object(
        service,
        "_with_markup",
        side_effect=lambda value, item, **kwargs: value,
    ):
        summaries = await service.list_sessions(user_id=user_id)

    assert summaries[0]["finder_name"] == "Finder"
    assert summaries[0]["cost_tt"] == Decimal(50)
    assert summaries[0]["gain_tt"] == Decimal(60)
    assert summaries[0]["gain_ttc"] == Decimal(65)
    repository.list_for_user.assert_awaited_once_with(user_id=user_id)
    lots.get_produced_valuations_by_session.assert_awaited_once_with(
        user_id=user_id,
        session_ids=[session.id],
    )


async def test_list_sessions_uses_tt_for_open_session_and_zero_for_closed_without_lots():
    """Keep current gains isolated and do not invent values for missing closed lots."""

    user_id = uuid4()
    produced = _produced_line()
    current_session = SimpleNamespace(
        id=uuid4(),
        ended_at=None,
        mining=SimpleNamespace(probe_cost_tt=Decimal(0), clic=1),
        lines=[produced],
    )
    closed_session = SimpleNamespace(
        id=uuid4(),
        ended_at=date(2026, 1, 2),
        mining=SimpleNamespace(probe_cost_tt=Decimal(0), clic=1),
        lines=[produced],
    )
    repository = SimpleNamespace(
        list_for_user=AsyncMock(return_value=[current_session, closed_session])
    )
    lots = SimpleNamespace(
        get_produced_valuations_by_session=AsyncMock(
            return_value={current_session.id: Decimal(999)}
        )
    )
    service = SessionMiningService(None, repository, lots, None, None, None, None, None)
    service.get_open_session = AsyncMock(
        return_value=SimpleNamespace(
            session=current_session,
            total_tt=Decimal(0),
            total_ttc=Decimal(0),
            finders=[],
            finder_amplifiers=[],
            finder_enhancers=[],
        )
    )

    summaries = await service.list_sessions(user_id=user_id)

    assert summaries[0]["gain_tt"] == summaries[0]["gain_ttc"] == Decimal(60)
    assert summaries[1]["gain_ttc"] == Decimal(0)
    lots.get_produced_valuations_by_session.assert_awaited_once_with(
        user_id=user_id,
        session_ids=[closed_session.id],
    )

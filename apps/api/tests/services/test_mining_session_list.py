"""Tests for mining session list financial summaries."""

from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

from api.db.models import SessionLineType
from api.services.session_mining_service import SessionMiningService


async def test_list_sessions_combines_costs_gains_and_realized_profit():
    """Include planned decay, probe burn and realized sales in an owned session summary."""
    user_id = uuid4()
    finder = SimpleNamespace(name="Finder", finder=object(), finder_amplifier=None,
                             enhancer=None, economy=None, is_untradeable=False)
    line = SimpleNamespace(type=SessionLineType.CONSUMED, lot=SimpleNamespace(
        origin=SimpleNamespace(item=finder)), decay=SimpleNamespace(decay_ttc=Decimal("10")))
    produced = SimpleNamespace(type=SessionLineType.PRODUCED, item=SimpleNamespace(
        economy=SimpleNamespace(tt=Decimal("2"))), quantity=30)
    session = SimpleNamespace(id=uuid4(), mining=SimpleNamespace(probe_cost_tt=Decimal("40"), clic=10), lines=[line, produced])
    repository = SimpleNamespace(list_for_user=AsyncMock(return_value=[session]))
    service = SessionMiningService(None, repository, None, None, None, None, None, None)
    service.get_open_session = AsyncMock(return_value=None)
    valuation = SimpleNamespace(get_item_lot_valuation=AsyncMock(return_value={"lots": [{"generated_sell_profit": Decimal("5")}] }))
    with patch('api.services.valuation_service.get_valuation_service', return_value=valuation), patch.object(service, '_with_markup', side_effect=lambda value, item, **kwargs: value):
        summaries = await service.list_sessions(user_id=user_id)
    assert summaries[0]['finder_name'] == 'Finder'
    assert summaries[0]['cost_tt'] == Decimal('50')
    assert summaries[0]['gain_tt'] == Decimal('60')
    assert summaries[0]['gain_ttc'] == Decimal('65')
    repository.list_for_user.assert_awaited_once_with(user_id=user_id)

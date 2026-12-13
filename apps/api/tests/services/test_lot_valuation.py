"""Verify that tool values and session costs use different acquisition rules."""

from decimal import Decimal
from types import SimpleNamespace

from api.entities.lot_valuation import LotValuation


def test_unlimited_purchase_premium_is_displayed_but_not_consumed():
    item = SimpleNamespace(name="Unlimited refiner")
    purchase = LotValuation(Decimal("40.34"), Decimal(200))

    assert purchase.display_markup(item) == (None, Decimal("159.66"))
    assert purchase.tool_decay_ttc(Decimal(10), item, purchase) == Decimal(10)


def test_limited_purchase_percentage_uses_initial_tt():
    item = SimpleNamespace(name="Limited finder (L)")
    purchase = LotValuation(Decimal(320), Decimal(372))

    assert purchase.display_markup(item) == (Decimal("116.25"), None)
    assert purchase.tool_decay_ttc(Decimal(10), item, purchase) == Decimal("11.625")

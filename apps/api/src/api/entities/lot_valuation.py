"""Acquisition pricing rules for lot consumption."""

from dataclasses import dataclass
from decimal import Decimal
from typing import TYPE_CHECKING

from .item_rules import is_limited_item

if TYPE_CHECKING:
    from api.db.models import Item


@dataclass(frozen=True)
class LotValuation:
    """Keep the original purchase amounts independent of remaining stock."""

    purchase_tt: Decimal
    purchase_ttc: Decimal

    def display_markup(self, item: "Item") -> tuple[Decimal | None, Decimal | None]:
        """Return the percentage for limited tools or the PED premium for unlimited ones."""
        if self.purchase_tt <= 0:
            return (Decimal(100), None) if is_limited_item(item) else (None, Decimal(0))
        if is_limited_item(item):
            return self.consumption_ttc(Decimal(100)), None
        return None, self.purchase_ttc - self.purchase_tt

    def consumption_ttc(self, consumed_tt: Decimal) -> Decimal:
        """Value consumed TT at the purchase ratio when the ratio is available."""
        if self.purchase_tt <= 0:
            return consumed_tt
        return consumed_tt * self.purchase_ttc / self.purchase_tt

    @staticmethod
    def tool_decay_ttc(decay: Decimal, item: "Item", purchase: "LotValuation | None") -> Decimal:
        """Only limited tools include their acquisition markup in decay."""
        if purchase is None or not is_limited_item(item):
            return decay
        return purchase.consumption_ttc(decay)

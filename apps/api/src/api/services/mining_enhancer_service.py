"""Validate equipped enhancers and describe their inventory and usage."""

from dataclasses import dataclass
from decimal import Decimal
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.core.exceptions import AppError, UnprocessingError
from api.db.models import Item, Tool

from .enhancer_service import EnhancerService, get_enhancer_service
from .lot_service import LotService


@dataclass(frozen=True)
class MiningEnhancerUsage:
    """Catalogue details, live available stock and recorded usage for one enhancer."""

    item: Item
    stock: int
    used: int
    unit_tt: Decimal | None = None
    unit_ttc: Decimal | None = None


class MiningEnhancerService:
    """Validate enhancer selections and report quantities by item."""

    def __init__(
        self,
        enhancer_service: EnhancerService,
        lot_service: LotService,
    ) -> None:
        """Bind enhancer catalogue and stock services."""
        self._enhancer_service = enhancer_service
        self._lot_service = lot_service

    async def describe(
        self, *, user_id: UUID, quantities: dict[UUID, int]
    ) -> list[MiningEnhancerUsage]:
        """Report used units and the total stock available to this session."""
        stocks = await self._lot_service.get_available_quantities(
            user_id=user_id, item_ids=quantities.keys()
        )
        items = await self._enhancer_service.get_items(quantities.keys())
        usage = []
        for item_id, used in quantities.items():
            item = items.get(item_id)
            if item is None:
                raise AppError(404, "Enhancer item not found")
            usage.append(
                MiningEnhancerUsage(item=item, stock=stocks.get(item_id, 0) + used, used=used)
            )
        return sorted(
            usage,
            key=lambda entry: (
                entry.item.enhancer.tool.value,
                entry.item.enhancer.socket,
            ),
        )

    async def validate_selection(
        self,
        *,
        user_id: UUID,
        tiers: dict[Tool, int],
        selections: dict[Tool, dict[str, UUID]],
    ) -> list[MiningEnhancerUsage]:
        """Validate selected enhancers against tool sockets and current stock."""
        expected = {
            (tool, socket): item_id
            for tool, selection in selections.items()
            for socket, item_id in selection.items()
        }
        quantities = dict.fromkeys(expected.values(), 0)
        usage = await self.describe(user_id=user_id, quantities=quantities)
        actual = {
            (entry.item.enhancer.tool, f"s{entry.item.enhancer.socket}"): entry.item.id
            for entry in usage
        }
        if expected != actual:
            raise UnprocessingError("Enhancer is incompatible with the selected socket")
        self._validate(usage, tiers)
        return usage

    @staticmethod
    def _validate(usage: list[MiningEnhancerUsage], tiers: dict[Tool, int]) -> None:
        """Check distinct unlocked sockets, owned stock and nonnegative recorded usage."""
        sockets = set()
        for entry in usage:
            details = entry.item.enhancer
            socket = (details.tool, details.socket)
            if (
                not 1 <= details.socket <= tiers.get(details.tool, 0)
                or socket in sockets
            ):
                raise UnprocessingError(
                    "Enhancer is incompatible with the selected tool tiers"
                )
            if entry.stock < 1 or not 0 <= entry.used <= entry.stock:
                raise UnprocessingError("Insufficient enhancer quantity available")
            sockets.add(socket)


def get_mining_enhancer_service(
    session: AsyncSession, lot_service: LotService
) -> MiningEnhancerService:
    """Build the enhancer selection service for mining sessions."""

    return MiningEnhancerService(get_enhancer_service(session, lot_service), lot_service)

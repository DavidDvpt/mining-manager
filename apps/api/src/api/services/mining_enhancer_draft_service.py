"""Validate and track equipped enhancers independently of the lot ledger."""

from dataclasses import dataclass
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.cache.mining_enhancer_draft_repository import MiningEnhancerDraftRepository
from api.core.config import get_settings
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


class MiningEnhancerDraftService:
    """Operate on enhancer drafts while callers serialize writes with the session row lock."""

    def __init__(
        self,
        repository: MiningEnhancerDraftRepository,
        enhancer_service: EnhancerService,
        lot_service: LotService,
    ) -> None:
        """Bind draft storage, enhancer catalogue and stock services."""
        self._repository = repository
        self._enhancer_service = enhancer_service
        self._lot_service = lot_service

    async def describe(
        self, *, user_id: UUID, quantities: dict[UUID, int]
    ) -> list[MiningEnhancerUsage]:
        """Return selected enhancers with live unreserved stock, ordered by role and socket."""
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
                MiningEnhancerUsage(item=item, stock=stocks.get(item_id, 0), used=used)
            )
        return sorted(
            usage,
            key=lambda entry: (
                entry.item.enhancer.tool.value,
                entry.item.enhancer.socket,
            ),
        )

    async def initialize(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
        tiers: dict[Tool, int],
        selections: dict[Tool, dict[str, UUID]],
    ) -> list[MiningEnhancerUsage]:
        """Validate the selected socket keys and save a zero-use draft for a new session."""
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
        await self._repository.save(session_id, quantities)
        return usage

    async def read(
        self, *, session_id: UUID, user_id: UUID
    ) -> list[MiningEnhancerUsage] | None:
        """Return active draft usage with current stock, or flag an absent draft."""
        quantities = await self._repository.load(session_id)
        if quantities is None:
            return None
        return await self.describe(user_id=user_id, quantities=quantities)

    async def recover(
        self,
        *,
        session_id: UUID,
        user_id: UUID,
        tiers: dict[Tool, int],
        quantities: dict[UUID, int],
    ) -> None:
        """Restore a missing draft from confirmed selections and counts within available stock."""
        if await self._repository.load(session_id) is not None:
            raise UnprocessingError("The enhancer draft is already available")
        self._validate(
            await self.describe(user_id=user_id, quantities=quantities), tiers
        )
        await self._repository.save(session_id, quantities)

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

    async def require_quantities(self, session_id: UUID) -> dict[UUID, int]:
        """Load the authoritative counters, requiring recovery when the key was lost."""
        quantities = await self.load_quantities(session_id)
        if quantities is None:
            raise UnprocessingError(
                "Restore the missing enhancer draft before continuing"
            )
        return quantities

    async def load_quantities(self, session_id: UUID) -> dict[UUID, int] | None:
        """Return the stored enhancer counters, or None when no draft exists."""

        return await self._repository.load(session_id)

    async def increment(
        self, *, session_id: UUID, user_id: UUID, item_id: UUID, delta: int = 1
    ) -> MiningEnhancerUsage:
        """Adjust selected usage by one, enforcing zero and live stock bounds."""
        if delta not in (-1, 1):
            raise UnprocessingError("Invalid enhancer adjustment")
        quantities = await self.require_quantities(session_id)
        if item_id not in quantities:
            raise UnprocessingError("The enhancer is not equipped in this session")
        quantities[item_id] += delta
        [entry] = await self.describe(
            user_id=user_id, quantities={item_id: quantities[item_id]}
        )
        if entry.used < 0 or (delta > 0 and entry.used > entry.stock):
            raise UnprocessingError("Invalid enhancer quantity")
        await self._repository.save(session_id, quantities)
        return entry

    async def discard(self, session_id: UUID) -> None:
        """Remove the session draft after settlement or a rolled-back creation."""
        await self._repository.discard(session_id)


def get_mining_enhancer_draft_service(
    session: AsyncSession, lot_service: LotService
) -> MiningEnhancerDraftService:
    """Create the mining draft service with the configured Redis database."""
    return MiningEnhancerDraftService(
        MiningEnhancerDraftRepository(get_settings().redis_url),
        get_enhancer_service(session, lot_service),
        lot_service,
    )

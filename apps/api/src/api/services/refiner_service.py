"""Business operations for refiner catalogue data."""

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import Refiner
from api.db.repositories import RefinerRepository

from .catalogue_service import ToolCatalogueService
from .lot_service import LotService, get_lot_service


class RefinerService(ToolCatalogueService[Refiner]):
    """Provide refiner catalogue use cases."""

    catalogue_name = "refiner"
    tool_attr = "refiner"
    tool_not_found_message = "Refiner lot not found"
    tool_required_message = "A refiner lot is required"


def get_refiner_service(
    session: AsyncSession, lot_service: LotService | None = None
) -> RefinerService:
    """Build a refiner service with optional lot-stock orchestration."""

    return RefinerService(
        RefinerRepository(session),
        lot_service=lot_service or get_lot_service(session),
    )

"""Business operations for refiner catalogue data."""

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import Refiner
from api.db.repositories import RefinerRepository

from .catalogue_service import CatalogueService
from .lot_service import LotService, get_lot_service


class RefinerService(CatalogueService[Refiner]):
    """Provide refiner catalogue use cases."""

    catalogue_name = "refiner"


def get_refiner_service(
    session: AsyncSession, lot_service: LotService | None = None
) -> RefinerService:
    """Build a refiner service with optional lot-stock orchestration."""

    return RefinerService(
        RefinerRepository(session),
        lot_service=lot_service or get_lot_service(session),
    )

"""Business operations for excavator catalogue data."""

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import Excavator
from api.db.repositories import ExcavatorRepository

from .catalogue_service import ToolCatalogueService
from .lot_service import LotService, get_lot_service


class ExcavatorService(ToolCatalogueService[Excavator]):
    """Provide excavator catalogue and inventory use cases."""

    catalogue_name = "excavator"
    tool_attr = "excavator"
    tool_not_found_message = "Excavator lot not found"
    tool_required_message = "An excavator lot is required"


def get_excavator_service(
    session: AsyncSession, lot_service: LotService | None = None
) -> ExcavatorService:
    """Build an excavator service with optional lot-stock orchestration."""

    return ExcavatorService(
        ExcavatorRepository(session),
        lot_service=lot_service or get_lot_service(session),
    )

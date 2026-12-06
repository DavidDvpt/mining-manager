"""Business operations for finder amplifier catalogue data."""

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import FinderAmplifier
from api.db.repositories import FinderAmplifierRepository

from .catalogue_service import ToolCatalogueService
from .lot_service import LotService, get_lot_service


class FinderAmplifierService(ToolCatalogueService[FinderAmplifier]):
    """Provide finder amplifier catalogue and inventory use cases."""

    catalogue_name = "finder amplifier"
    tool_attr = "finder_amplifier"
    tool_not_found_message = "Finder amplifier lot not found"
    tool_required_message = "A finder amplifier lot is required"


def get_finder_amplifier_service(
    session: AsyncSession, lot_service: LotService | None = None
) -> FinderAmplifierService:
    """Build a finder amplifier service with optional lot-stock orchestration."""

    return FinderAmplifierService(
        FinderAmplifierRepository(session),
        lot_service=lot_service or get_lot_service(session),
    )

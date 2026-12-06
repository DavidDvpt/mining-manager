"""Business operations for finder catalogue data."""

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models.finder import Finder
from api.db.repositories import FinderRepository

from .catalogue_service import ToolCatalogueService
from .lot_service import LotService, get_lot_service


class FinderService(ToolCatalogueService[Finder]):
    """Provide finder catalogue and inventory use cases."""

    catalogue_name = "finder"
    tool_attr = "finder"
    tool_not_found_message = "Finder lot not found"
    tool_required_message = "A finder lot is required"


def get_finder_service(
    session: AsyncSession, lot_service: LotService | None = None
) -> FinderService:
    """Build a finder service with optional lot-stock orchestration."""

    return FinderService(
        FinderRepository(session),
        lot_service=lot_service or get_lot_service(session),
    )

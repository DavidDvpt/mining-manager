"""Persistence queries for finder amplifier items."""

from api.db.models import FinderAmplifier

from .catalogue_repository import CatalogueRepository


class FinderAmplifierRepository(CatalogueRepository[FinderAmplifier]):
    """Load finder amplifier items with their economy and details."""

    relationship_attr = "finder_amplifier"

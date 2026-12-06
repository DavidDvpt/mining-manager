"""Persistence queries for refiner items."""

from api.db.models import Refiner

from .catalogue_repository import CatalogueRepository


class RefinerRepository(CatalogueRepository[Refiner]):
    """Load refiner items with their economy and details."""

    relationship_attr = "refiner"

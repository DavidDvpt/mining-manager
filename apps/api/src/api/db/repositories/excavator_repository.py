"""Persistence queries for excavator items."""

from api.db.models import Excavator

from .catalogue_repository import CatalogueRepository


class ExcavatorRepository(CatalogueRepository[Excavator]):
    """Load excavator items with their economy and details."""

    relationship_attr = "excavator"

"""Persistence queries for finder items."""

from api.db.models.finder import Finder

from .catalogue_repository import CatalogueRepository


class FinderRepository(CatalogueRepository[Finder]):
    """Load finder items with their economy and finder details."""

    relationship_attr = "finder"

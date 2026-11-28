"""Many-to-many relation between mining loot and planets."""

from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey
from sqlalchemy.dialects.postgresql import UUID as PostgresUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..base import Base

if TYPE_CHECKING:
    from .session_loot import SessionLoot
    from .planet import Planet


class SessionLootPlanet(Base):
    __tablename__ = "session_loot_planet"

    planet_id: Mapped[UUID] = mapped_column(
        PostgresUUID(as_uuid=True),
        ForeignKey("planet.id", ondelete="CASCADE"),
        primary_key=True,
    )
    session_loot_id: Mapped[UUID] = mapped_column(
        PostgresUUID(as_uuid=True),
        ForeignKey("session_loot.id", ondelete="CASCADE"),
        primary_key=True,
    )

    planet: Mapped["Planet"] = relationship(back_populates="session_loot_links")
    session_loot: Mapped["SessionLoot"] = relationship(
        back_populates="planet_links"
    )

"""Planets where mining loot can be found."""

from datetime import date
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Date, String, text
from sqlalchemy.dialects.postgresql import UUID as PostgresUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..base import Base

if TYPE_CHECKING:
    from .session_loot_planet import SessionLootPlanet


class Planet(Base):
    __tablename__ = "planet"

    id: Mapped[UUID] = mapped_column(
        PostgresUUID(as_uuid=True),
        primary_key=True,
        server_default="gen_random_uuid()",
    )
    name: Mapped[str] = mapped_column(String(), nullable=False)
    nexus_url: Mapped[str | None] = mapped_column(String(), nullable=True)
    created_at: Mapped[date] = mapped_column(
        Date, nullable=False, server_default=text("now()")
    )
    updated_at: Mapped[date | None] = mapped_column(Date, nullable=True)

    session_loot_links: Mapped[list["SessionLootPlanet"]] = relationship(
        back_populates="planet", cascade="all, delete-orphan"
    )

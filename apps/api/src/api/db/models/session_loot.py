"""Resources that can be obtained while mining."""

from datetime import date
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import Date, text
from sqlalchemy import Enum as SqlEnum
from sqlalchemy.dialects.postgresql import UUID as PostgresUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..base import Base
from .session_loot_type import SessionLootType

if TYPE_CHECKING:
    from .session_loot_planet import SessionLootPlanet


class SessionLoot(Base):
    __tablename__ = "session_loot"

    id: Mapped[UUID] = mapped_column(
        PostgresUUID(as_uuid=True),
        primary_key=True,
        server_default="gen_random_uuid()",
    )
    type: Mapped[SessionLootType] = mapped_column(
        SqlEnum(SessionLootType, name="session_loot_type"),
        nullable=False,
    )
    resource_id: Mapped[UUID] = mapped_column(
        PostgresUUID(as_uuid=True), nullable=False
    )
    created_at: Mapped[date] = mapped_column(
        Date, nullable=False, server_default=text("now()")
    )
    updated_at: Mapped[date | None] = mapped_column(Date, nullable=True)

    planet_links: Mapped[list["SessionLootPlanet"]] = relationship(
        back_populates="session_loot", cascade="all, delete-orphan"
    )

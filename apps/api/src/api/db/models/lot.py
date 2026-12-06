"""Base lot model."""

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    cast,
    text,
)
from sqlalchemy import Enum as SqlEnum
from sqlalchemy.dialects.postgresql import UUID as PostgresUUID
from sqlalchemy.orm import Mapped, foreign, mapped_column, relationship

from ..base import Base
from .lot_type import LotType
from .session_line import SessionLine

if TYPE_CHECKING:
    from .enhancer_lot import EnhancerLot
    from .material_lot import MaterialLot
    from .tool_lot import ToolLot
    from .user import User


class Lot(Base):
    __tablename__ = "lot"
    __table_args__ = (
        CheckConstraint("qty >= 0", name="ck_lot_qty_non_negative"),
        CheckConstraint(
            "reserved >= 0 AND reserved <= qty",
            name="ck_lot_reserved_between_zero_and_qty",
        ),
    )

    id: Mapped[UUID] = mapped_column(
        PostgresUUID(as_uuid=True),
        primary_key=True,
        server_default=text("gen_random_uuid()"),
    )
    user_id: Mapped[UUID] = mapped_column(
        PostgresUUID(as_uuid=True),
        ForeignKey("user.id", ondelete="CASCADE"),
        nullable=False,
    )
    type: Mapped[LotType] = mapped_column(
        SqlEnum(LotType, name="lot_type"),
        nullable=False,
    )
    origin_id: Mapped[str] = mapped_column(String(), nullable=False)
    qty: Mapped[int] = mapped_column(Integer, nullable=False)
    final_valuation: Mapped[Decimal] = mapped_column(
        Numeric(), nullable=False, server_default=text("0")
    )
    reserved: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=text("now()"),
    )
    updated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, server_default=None
    )
    is_active: Mapped[bool] = mapped_column(
        nullable=False, server_default=text("true")
    )

    material_lot: Mapped["MaterialLot | None"] = relationship(
        back_populates="lot", uselist=False
    )
    tool_lot: Mapped["ToolLot | None"] = relationship(
        back_populates="lot", uselist=False
    )
    enhancer_lot: Mapped["EnhancerLot | None"] = relationship(
        back_populates="lot", uselist=False
    )
    user: Mapped["User"] = relationship()
    origin: Mapped["SessionLine | None"] = relationship(
        primaryjoin=lambda: foreign(Lot.origin_id) == cast(SessionLine.id, String),
        viewonly=True,
        uselist=False,
    )

"""Request and response schemas for mining session creation."""

from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from api.db.models import SessionMiningSearchType
from api.entities.consumed_line_category import ConsumedLineCategory

from .base import ApiResponseModel
from .enhancer_schema import EnhancerDetailsResponse
from .item_schema import ItemSummaryResponse
from .lot_schema import UnstackableLotResponse
from .session_schema import SessionResponse


class CreateMiningSessionRequest(BaseModel):
    """Validate the tools and stackable enhancers for a mining session."""

    model_config = ConfigDict(populate_by_name=True)

    clics: int = Field(gt=0)
    search_type: SessionMiningSearchType = Field(alias="searchType")
    finder: list[UUID] = Field(min_length=1)
    session_zone: UUID | None = Field(default=None, alias="sessionZone")
    excavators: list[UUID] = Field(min_length=1)
    finder_amplifiers: list[UUID] = Field(
        default_factory=list, alias="finderAmplifiers"
    )
    finder_enhancers: dict[str, UUID] = Field(
        default_factory=dict, alias="finderEnhancers"
    )
    excavator_enhancers: dict[str, UUID] = Field(
        default_factory=dict, alias="excavatorEnhancers"
    )

    @field_validator("finder_enhancers", "excavator_enhancers")
    @classmethod
    def validate_enhancer_sockets(cls, value: dict[str, UUID]) -> dict[str, UUID]:
        """Require enhancer map keys to use the ``s1`` through ``s10`` format."""

        invalid_keys = [
            key
            for key in value
            if not key.startswith("s") or not key[1:].isdigit()
            or not 1 <= int(key[1:]) <= 10
        ]
        if invalid_keys:
            raise ValueError("Enhancer sockets must be named s1 through s10")
        return value


class CreateMiningSessionResponse(ApiResponseModel):
    """Serialize the created mining setup and its initial cost summary."""

    session_id: UUID
    probe_cost_tt: Decimal
    finder: list[UnstackableLotResponse]
    excavators: list[UnstackableLotResponse]
    finder_amplifiers: list[UnstackableLotResponse] = Field(
        alias="finderAmplifiers"
    )
    finder_enhancers: list["MiningEnhancerResponse"] = Field(
        default_factory=list, alias="finderEnhancers"
    )
    excavator_enhancers: list["MiningEnhancerResponse"] = Field(
        default_factory=list, alias="excavatorEnhancers"
    )
    cost: "MiningSessionCostResponse"


class CloseToolLineRequest(BaseModel):
    """Validate the final decay and optional TT of one tool line."""

    line_id: UUID = Field(alias="lineId")
    decay: Decimal = Field(ge=0)
    tt: Decimal | None = Field(default=None, ge=0)


class CloseProducedLineRequest(BaseModel):
    """Validate the confirmed quantity of one produced line."""

    line_id: UUID = Field(alias="lineId")
    quantity: int = Field(ge=0)


class CloseEnhancerRequest(BaseModel):
    """Validate the confirmed consumed quantity of one equipped enhancer."""

    item_id: UUID = Field(alias="itemId")
    quantity: int = Field(ge=0)


class CloseMiningSessionRequest(BaseModel):
    """Validate final excavator and produced values."""

    finders: list[CloseToolLineRequest] = Field(default_factory=list)
    excavators: list[CloseToolLineRequest] = Field(default_factory=list)
    amplifiers: list[CloseToolLineRequest] = Field(default_factory=list)
    produced: list[CloseProducedLineRequest] = Field(default_factory=list)
    enhancers: list[CloseEnhancerRequest] = Field(
        default_factory=list, description="Omitted enhancers keep their recorded usage."
    )


class MiningEnhancerResponse(ApiResponseModel):
    """Serialize one enhancer socket, its catalogue item, and stock usage."""

    socket: int
    item: ItemSummaryResponse
    enhancer: EnhancerDetailsResponse
    stock: int
    used: int


class MiningSessionCostResponse(ApiResponseModel):
    """Serialize the TT and markup-adjusted TTC session cost."""

    tt: Decimal
    ttc: Decimal


class MiningEnhancerUsageResponse(ApiResponseModel):
    """Serialize an enhancer item and its total consumed units for a socket."""

    socket: int
    item: ItemSummaryResponse
    quantity: int
    stock: int
    unit_tt: Decimal | None = None
    unit_ttc: Decimal | None = None


class ConsumedMiningLineResponse(ApiResponseModel):
    """Serialize the recorded usage and cost of one consumed inventory lot."""

    id: UUID
    lot_id: UUID
    item: ItemSummaryResponse
    category: ConsumedLineCategory
    quantity: int | None = Field(description="Units consumed; null for a tool.")
    decay_tt: Decimal | None = Field(description="Recorded tool decay; null for an enhancer.")
    cost_tt: Decimal
    cost_ttc: Decimal


class CurrentMiningSessionResponse(SessionResponse):
    """Serialize the open mining session's equipment, consumed lines and current cost."""

    clics: int
    probe_cost_tt: Decimal
    search_type: SessionMiningSearchType
    finder: list[UnstackableLotResponse]
    finder_tier: int | None
    excavators: list[UnstackableLotResponse]
    excavator_line_ids: dict[UUID, UUID] = Field(
        default_factory=dict, description="Session line ID keyed by excavator lot ID."
    )
    finder_amplifiers: list[UnstackableLotResponse]
    finder_enhancers: list[MiningEnhancerUsageResponse]
    excavator_enhancers: list[MiningEnhancerUsageResponse]
    consumed_lines: list[ConsumedMiningLineResponse]
    cost: MiningSessionCostResponse


class MiningSessionListResponse(SessionResponse):
    """Summarize equipment, costs and earnings for a mining session."""

    finder_name: str | None
    amplifier: bool
    finder_enhancer: bool
    clics: int
    cost_tt: Decimal
    cost_ttc: Decimal
    gain_tt: Decimal
    gain_ttc: Decimal

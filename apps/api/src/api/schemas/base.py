"""Shared Pydantic configuration for API response schemas."""

import re
from datetime import date, datetime
from typing import Annotated

from pydantic import BaseModel, BeforeValidator, ConfigDict


def to_camel(value: str) -> str:
    """Convert a snake_case field name to the camelCase API representation."""

    return re.sub(r"_([a-zA-Z0-9])", lambda match: match.group(1).upper(), value)


def _truncate_to_date(value: object) -> object:
    """Drop the time of a timestamp so it validates as a date."""

    return value.date() if isinstance(value, datetime) else value


TimestampDate = Annotated[date, BeforeValidator(_truncate_to_date)]


class ApiResponseModel(BaseModel):
    """Base model that serializes every API response field using camelCase."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        from_attributes=True,
        populate_by_name=True,
    )

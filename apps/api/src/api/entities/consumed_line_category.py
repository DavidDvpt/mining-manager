"""Roles of the inventory consumed by a mining session."""

from enum import Enum


class ConsumedLineCategory(str, Enum):
    """Role of a consumed line, declared in display order."""

    FINDER = "FINDER"
    AMPLIFIER = "AMPLIFIER"
    EXCAVATOR = "EXCAVATOR"
    ENHANCER = "ENHANCER"

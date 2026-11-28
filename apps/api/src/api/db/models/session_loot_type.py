"""Types of mining loot."""

from enum import Enum


class SessionLootType(str, Enum):
    E = "E"
    O = "O"
    PICK_UP = "PICK_UP"

"""Redis storage for the selected enhancers and their open-session counters."""

import json
import logging
from uuid import UUID

from redis.asyncio import Redis
from redis.exceptions import RedisError

from api.core.exceptions import AppError

logger = logging.getLogger(__name__)


class MiningEnhancerDraftRepository:
    """Store one draft per mining session, keeping an empty draft distinct from a missing key."""

    def __init__(self, redis_url: str) -> None:
        """Bind the Redis connection URL used by each draft operation."""
        self._redis_url = redis_url

    @staticmethod
    def _key(session_id: UUID) -> str:
        """Return the Redis key for the globally unique mining session."""
        return f"mining:session:{session_id}:enhancers"

    async def load(self, session_id: UUID) -> dict[UUID, int] | None:
        """Read the draft by session, returning None only when its key is absent."""
        try:
            async with Redis.from_url(
                self._redis_url, socket_connect_timeout=2, socket_timeout=2
            ) as redis:
                value = await redis.get(self._key(session_id))
        except RedisError as exc:
            raise AppError(503, "Mining enhancer storage is unavailable") from exc
        if value is None:
            return None
        return {UUID(item_id): used for item_id, used in json.loads(value).items()}

    async def save(self, session_id: UUID, quantities: dict[UUID, int]) -> None:
        """Replace the session draft without setting an expiration."""
        value = json.dumps({str(item_id): used for item_id, used in quantities.items()})
        try:
            async with Redis.from_url(
                self._redis_url, socket_connect_timeout=2, socket_timeout=2
            ) as redis:
                await redis.set(self._key(session_id), value)
        except RedisError as exc:
            raise AppError(503, "Mining enhancer storage is unavailable") from exc

    async def discard(self, session_id: UUID) -> None:
        """Delete a settled draft, logging Redis failures after the SQL commit."""
        try:
            async with Redis.from_url(
                self._redis_url, socket_connect_timeout=2, socket_timeout=2
            ) as redis:
                await redis.delete(self._key(session_id))
        except RedisError:
            logger.warning(
                "Could not delete mining enhancer draft %s", session_id, exc_info=True
            )

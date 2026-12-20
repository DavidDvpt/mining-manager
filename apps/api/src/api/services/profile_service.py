"""Profile use cases."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import Profile
from api.db.repositories import ProfileRepository


class ProfileService:
    """Read and update the authenticated user's profile."""

    def __init__(self, session: AsyncSession) -> None:
        """Use the request session for profile persistence."""
        self._session = session
        self._repository = ProfileRepository(session)

    @staticmethod
    def serialize(profile: Profile) -> dict:
        """Return the profile fields in their internal API representation."""
        return {
            "user_id": str(profile.user_id),
            "email": profile.email,
            "firstname": profile.firstname,
            "lastname": profile.lastname,
        }

    async def get(self, user_id: UUID) -> dict | None:
        """Return the user's profile, or None when it does not exist."""
        profile = await self._repository.get_by_user_id(user_id)
        return self.serialize(profile) if profile else None

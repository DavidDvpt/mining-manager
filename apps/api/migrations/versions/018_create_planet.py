"""Create planet and session zone tables and seed the planet catalogue."""

import sqlalchemy as sa
from alembic import op

revision = "018_create_planet"
down_revision = "017_create_claims"
branch_labels = None
depends_on = None


PLANETS = [
    ("Entropia Universe", "/planets/0"),
    ("Calypso", "/planets/1"),
    ("Arkadia", "/planets/2"),
    ("Monria", "/planets/3"),
    ("ROCKtropia", "/planets/4"),
    ("Toulan", "/planets/5"),
    ("Next Island", "/planets/6"),
    ("Cyrene", "/planets/7"),
    ("DSEC9", "/planets/8"),
    ("Hunt The THING", "/planets/9"),
    ("Ancient Greece", "/planets/11"),
    ("Arkadia Underground", "/planets/12"),
    ("Arkadia Moon", "/planets/13"),
    ("Secret Island", "/planets/14"),
    ("Asteroid F.O.M.A.", "/planets/15"),
    ("Crystal Palace", "/planets/16"),
    ("Space", "/planets/17"),
    ("HELL", "/planets/18"),
    ("ARIS", "/planets/19"),
    ("Setesh", "/planets/20"),
    ("Howling Mine", "/planets/21"),
    ("The HUB", "/planets/24"),
]


def upgrade() -> None:
    """Create the planet catalogue and owned session-zone tables."""

    planet_table = op.create_table(
        "planet",
        sa.Column(
            "id",
            sa.Uuid(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("nexus_url", sa.String(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.bulk_insert(
        planet_table,
        [{"name": name, "nexus_url": url} for name, url in PLANETS],
    )

    op.create_table(
        "session_zone",
        sa.Column(
            "id",
            sa.Uuid(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("name", sa.String(), nullable=False),
        sa.Column("planete_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["planete_id"], ["planet.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["user.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_foreign_key(
        "fk_session_mining_session_zone_id_session_zone",
        "session_mining",
        "session_zone",
        ["session_zone_id"],
        ["id"],
        ondelete="CASCADE",
    )

def downgrade() -> None:
    """Drop the session-zone and planet tables."""

    op.drop_constraint(
        "fk_session_mining_session_zone_id_session_zone",
        "session_mining",
        type_="foreignkey",
    )
    op.drop_table("session_zone")
    op.drop_table("planet")

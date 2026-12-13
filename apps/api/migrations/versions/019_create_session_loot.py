"""create mining loot and planet relation tables"""

from datetime import datetime, timezone
from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision = "019_create_session_loot"
down_revision = "018_create_planet"
branch_labels = None
depends_on = None


# Mining loot export dated 2026-11-28; food and natural materials are pick-ups.
SESSION_LOOT = [
    ("b68847c8-fc70-4be3-be1b-cce5d4b35e9c", "O"),
    ("4c69ad5e-a956-4ff9-830f-32413d542291", "O"),
    ("a6cc6c94-3dce-4943-b855-cec45a47a8d6", "O"),
    ("e223eb20-9279-4349-9ca1-4278920e7ac3", "O"),
    ("40ccbbe4-85d0-4fa4-8d6d-04af16298775", "O"),
    ("1e8ba50f-dce2-479c-a746-d770c2ae4a5e", "O"),
    ("bd7e95c4-efe3-40db-ae02-1ba2dce129a0", "O"),
    ("1a2308a8-1458-4a1c-9b95-5c9ec72e316f", "O"),
    ("19ba7d8c-971e-465d-8eb8-c02404b3b773", "O"),
    ("0e9add66-edc2-47c0-9908-06d42e053462", "O"),
    ("ce9231f3-8745-4e79-a0ce-b88cfb701862", "O"),
    ("e5c1cab0-0f34-4680-b705-3b54d9aa6ab1", "O"),
    ("6c3afd69-bc49-49eb-bbb1-dba3c22ce61a", "O"),
    ("ff09b1fd-1a37-4b99-91ce-9db264bcc868", "O"),
    ("ac932df8-3c43-4249-b557-9782c344dd07", "O"),
    ("46025621-0547-435a-8dcf-d88494df738d", "O"),
    ("0bef111a-a38e-4529-bd00-b86d18c938fd", "O"),
    ("12f8067a-c0a1-472d-9d3f-831a7734e82a", "O"),
    ("53febd37-b41b-4b57-8155-3713d90536f4", "O"),
    ("5bc77b0e-ad34-42d6-bd93-aed70cef3e1b", "O"),
    ("dac558f9-5840-4240-b7f2-d3201d675ea4", "O"),
    ("54dd6ad0-d688-40e2-b455-ac268d9ad24b", "O"),
    ("efe299b3-a8bd-481a-96d8-835b3e11a5c5", "O"),
    ("2d167cff-77f6-4046-a382-015ac0945143", "O"),
    ("494aa0c1-34a8-4a1c-a29b-716e3d613d7b", "O"),
    ("9725697a-4ac9-4831-ad95-d6083234ae9f", "O"),
    ("65716b49-1c2f-49f8-9f08-7db5ab2e6d74", "O"),
    ("6ffec8dc-6bdb-4fbc-8969-8579aa69ac2d", "O"),
    ("1f654e37-2ea7-43cd-8f3f-5a1f672c6296", "O"),
    ("b8bd258a-bbba-4773-8b99-c904bd591893", "O"),
    ("fa12d746-3303-47e0-bbe5-a86a4dd9e8a1", "O"),
    ("901ab6b6-5653-4c3f-a9e2-35fd2aba0be7", "O"),
    ("691881f2-d58d-47d1-b6ba-006e64488a57", "O"),
    ("661941a0-a756-4314-83cb-5c6df7b2fd89", "O"),
    ("3b82064e-2b4b-4fa5-873c-6c6c90358ce1", "O"),
    ("4996d19a-4c2f-4f8f-bc2b-ea5ac9164494", "O"),
    ("a0a2cdaa-bd9a-48f7-8bd4-d5b5069b4f85", "O"),
    ("536a71df-5562-4f18-8853-e067abc243fa", "O"),
    ("5d51e890-b6c3-49d7-adba-373d3332f272", "O"),
    ("573c1c62-9020-4844-bbcf-27a55d55d48f", "O"),
    ("ba216add-fa45-4bf8-91fa-7276454a043d", "O"),
    ("c16e1b2c-0ae6-4bac-a3dd-e9d8c4c28fbe", "O"),
    ("4b60f593-ddfb-4892-bc3b-f22084f49577", "O"),
    ("c6214782-1b5f-4011-9e84-8a5d5b74d520", "O"),
    ("11472af5-cc49-473a-acb1-3e1930dc2583", "O"),
    ("bfddb345-3a7f-4935-8812-2bbcee783173", "O"),
    ("6aae1029-48b6-48a9-bca1-29762cb05ae6", "O"),
    ("a0e7c90d-a362-42ec-b50e-3c0ce95f9f64", "O"),
    ("be7ca1fb-3c1d-45db-aeb1-1fe4c2451a91", "O"),
    ("4f8f51e1-210a-488a-ab6c-93d0c1014961", "O"),
    ("6d012744-6519-4cbc-ba50-dc75295a20da", "O"),
    ("876b2c09-c69b-4495-bb20-9d9a4ae5d56e", "O"),
    ("5aa0f493-164d-42ca-a144-9df9dffc7f85", "O"),
    ("f0beeeed-435c-418b-ba16-cb75149f37ea", "O"),
    ("6e4282ae-5ab4-427d-afaf-2cda0d716344", "O"),
    ("3a41cd77-4ecb-4664-8b34-125f77ddb112", "O"),
    ("66c129f0-5c9e-49c9-a994-b4183646aa3e", "O"),
    ("66c129f0-5c9e-49c9-a994-b4183646aa3e", "E"),
    ("773a053d-1128-4494-8444-9055fa939d5e", "O"),
    ("891181c5-eeba-4457-8a69-318e1a5912f9", "O"),
    ("63791301-01e7-4c18-a9cf-10be14f9db00", "O"),
    ("8d1c7e33-65e7-4e3b-ba68-ae1d74c5162e", "O"),
    ("2dcde8fc-e90f-4edc-be3b-8bde7dbdcd27", "O"),
    ("80984225-2c56-423d-bce9-1b7a936eeb54", "O"),
    ("4313d9f2-c22f-4e8a-be77-3d07d479ec47", "O"),
    ("5e345b13-f5c2-4ea5-ad7f-89cf331ca6de", "O"),
    ("08089f5d-13a7-46f2-86e7-a221db4eb972", "O"),
    ("775f1871-3257-4ad4-a2ea-d97b7f1d2b8a", "O"),
    ("7e9929f9-dc19-4132-9998-fceab70224fa", "O"),
    ("231c9890-3095-44fa-81c3-8e8925d322ee", "O"),
    ("cb408a05-ca4d-46d6-94e7-7cdd6268eefa", "O"),
    ("5a362c03-9fc3-420a-805f-05f33ec4f967", "O"),
    ("37387ea1-a516-4118-9396-3c412d464761", "O"),
    ("1ca31d72-3d1a-4684-acca-6e8d9f747746", "O"),
    ("4e057008-4d4a-4543-b8c7-ef74eaba5768", "O"),
    ("8df560d8-f5c7-4122-bfa8-9cef164c6ab6", "O"),
    ("6629a4d5-e1c3-4936-9a41-5bbb54c3847c", "O"),
    ("968d3f09-ddfe-4e80-863e-955fba506f94", "O"),
    ("8267b6a6-3b60-490f-918f-2555a3702f32", "O"),
    ("8b286ba0-87bf-40d7-aeec-162bda982c76", "O"),
    ("822b3530-7913-47bc-ad9d-74840308213f", "O"),
    ("6bd43da5-a231-4ee8-91e4-54887d3d62b0", "O"),
    ("9bac891f-fa2a-4554-9e17-e4d9360ed006", "O"),
    ("8243bf7a-2eca-4041-a401-64b21b6e085f", "O"),
    ("50439e88-90b2-463c-9b30-a66859c7afb8", "O"),
    ("f42d0199-0bf6-4b68-82ad-9e65e00a4f79", "O"),
    ("fafcc069-2e51-41fe-b831-476e1ca03c70", "O"),
    ("05236e1e-2d20-49cd-a0eb-090b2d91c582", "O"),
    ("ca332864-388f-4256-87f1-03720e8cc9bf", "O"),
    ("d3015061-dfdd-4a83-81a9-6516b3b2ed63", "O"),
    ("1a8c6cad-b42d-43c6-99d1-cd9e1d729cac", "O"),
    ("9a37dd5c-314f-4d6a-9648-aebdb303706d", "O"),
    ("ad81e073-a223-424e-a2de-8f5bf0e28091", "O"),
    ("03b89d02-d93a-4eef-a17a-77a5ef46c2fb", "E"),
    ("0ab8fe1c-05fc-47ff-9360-bab8ba283591", "E"),
    ("0ea3dfa7-a97b-454c-b8c8-2ec4ef9ec505", "E"),
    ("108b9d9d-d43e-4b2a-9c1e-b9bc25b87b14", "E"),
    ("db260d0a-7713-480d-978f-54303ae77009", "E"),
    ("1e703d83-9848-41d2-9c0e-9ce909f43801", "E"),
    ("1f355933-9483-4ecc-ac0e-eb7b4642c822", "E"),
    ("2034ec79-65af-4914-8973-6a24d8efe255", "E"),
    ("25267b5e-386d-44aa-b1d2-054bed2f3ec9", "E"),
    ("2ab88b6a-a374-4def-afcf-621c3ec23d5e", "E"),
    ("319ad745-ae09-4ae3-8060-31dbe5feb938", "E"),
    ("3232a92b-ad28-42f6-ac4f-11613cab525e", "E"),
    ("33866f8b-0651-403b-8e4e-799196b636d4", "E"),
    ("34e67746-e72c-4456-ae7c-5994e6be37d6", "E"),
    ("35cc1ccf-cd1b-4b68-9afa-6d3097ed1a0e", "E"),
    ("37ea2db8-353d-4490-896b-062593639384", "E"),
    ("399996c0-7e17-4e26-9d90-91c306010978", "E"),
    ("4869453d-73c1-40fd-b653-2509d8078650", "E"),
    ("496dd63d-4535-437d-80ee-90f5a571a806", "E"),
    ("49e93eb1-e798-4d3a-822f-52b61aba74f5", "E"),
    ("49ed5722-86d9-4358-b59d-77aaee5617ab", "E"),
    ("4a7df8e9-10c6-4d53-a79d-e41f83614ecd", "E"),
    ("4b3c08dd-7ff1-429a-9f7e-b20448f6df2b", "E"),
    ("4e1a37dd-8ed4-4edb-8913-32cd0c5fe759", "E"),
    ("5423c7f1-3965-41be-bc7b-f64c50855ea7", "E"),
    ("54d911b3-1296-402d-bbcc-c75847ebd04a", "E"),
    ("5c56fa9f-308d-4c36-bd7f-3055322769cc", "E"),
    ("5e590d43-8ece-48b7-9891-f45507fc8e1b", "E"),
    ("63694005-c499-4167-b9c3-4b9ba11e5d96", "E"),
    ("63a4cea0-d79e-49e0-8c5f-6b4bd4ea489d", "E"),
    ("6d03c132-f9ff-4e09-8ea9-125ffb73d87a", "E"),
    ("6da65536-6bbc-444d-8a1f-e26cfb761bba", "E"),
    ("6f3da4f6-172c-435b-bd08-524985aef9d8", "E"),
    ("7390cdc8-e582-4a75-8c98-c749b4fcf921", "E"),
    ("79957c0a-8cfd-4f57-bcc2-4fef5cd7dcb2", "E"),
    ("7a07de34-6791-496c-a042-94f3153b68a3", "E"),
    ("7aa2b355-ae91-40e1-9dc0-c446f8b2cf67", "E"),
    ("7d80d9da-e18f-4589-8b4c-baafb6be14a1", "E"),
    ("7e5312ed-e805-42f5-9113-3ffa1a4ccff4", "E"),
    ("8024b192-17fc-4db2-835b-625000ebb561", "E"),
    ("80f1b5ec-488b-4b8d-a759-c119374a56d1", "E"),
    ("8995639f-8e2b-463d-9998-d5ad6a928fca", "E"),
    ("8ca70c9a-1ebd-4f0e-a719-750e4a04d46d", "E"),
    ("8e297297-0d23-44dc-b7f6-309f934a07c2", "E"),
    ("9033e982-18a4-4abd-8968-6fd2783ac7f1", "E"),
    ("915a8a68-f689-4386-8b2d-d19bc21eb884", "E"),
    ("933957b6-d801-4820-a63b-ff35613da01a", "E"),
    ("9bb98621-8e0c-4f2d-8cb8-822a39e6fed7", "E"),
    ("a9cae7ca-e19e-4c92-9fbf-9ef39f4ad1d2", "E"),
    ("aaa1e043-cbde-469e-9bad-dd87c531126b", "E"),
    ("b7b2102e-6805-458d-bb1d-6f26e4184916", "E"),
    ("ba8ac4f9-2d9b-4d75-a767-8ac9120131cf", "E"),
    ("baf5a32f-0ced-49f6-8fd8-241bbedc6a53", "E"),
    ("bb15856c-eef3-4433-ad80-66e9756e9f58", "E"),
    ("bc62c95d-1b50-4917-800e-bc81fa38615b", "E"),
    ("beb4d76b-ccb0-427c-9ed3-0284893d3c46", "E"),
    ("c44f97a4-8a32-4831-8018-fb882ba5f8be", "E"),
    ("c964f05f-5187-4101-a62e-6564ca9e03d3", "E"),
    ("cdda8327-3249-49e6-b76c-f36ca76c1e53", "O"),
    ("cdda8327-3249-49e6-b76c-f36ca76c1e53", "E"),
    ("d336db79-4df7-4d17-ae07-375d2e922473", "E"),
    ("d7e828e6-5d80-45d9-afdc-a94fd2555b6f", "E"),
    ("ddb6d78e-67a6-4b0c-8f80-3003f3b33f08", "E"),
    ("ded6abfe-1f78-437b-9613-4a70ea6ee40d", "E"),
    ("e1494cc9-d8aa-45c4-9c8f-3caff4ca92b2", "E"),
    ("e567c496-8f7e-42aa-b635-45d6bceae911", "E"),
    ("e84a5242-c7ac-4a47-ba82-91b7b3bad34c", "E"),
    ("ef04acf6-9e49-4ab7-97f5-c5e283ce7249", "E"),
    ("f0d22c44-8552-4eee-ad42-318fe13bbb5b", "E"),
    ("fb0bebac-5822-4eab-b94b-4fd799463687", "E"),
    ("fe2a906a-e33d-4b9c-ac3f-174eb285e2f0", "E"),
    ("ad9fcabe-573d-4f43-8e12-c860cdd8c7c9", "PICK_UP"),
    ("70710ff2-0a06-4ba8-8f6d-ed15ba022e03", "PICK_UP"),
    ("1515e3ba-f18c-4789-bd1e-fca473e5dc04", "PICK_UP"),
    ("49e7d8cd-7843-4277-b2ef-aa2fcd6fb3b9", "PICK_UP"),
    ("0c0b8e3e-891c-4877-b52d-b836e9447ebe", "PICK_UP"),
    ("18f994f4-edf0-489d-82d8-2c4aef0065ee", "PICK_UP"),
    ("dfa05049-0db4-40cb-98d7-c9f8a2b30868", "PICK_UP"),
    ("5597b477-f071-4826-b463-3a8e25780d82", "O"),
    ("5597b477-f071-4826-b463-3a8e25780d82", "E"),
]

def upgrade() -> None:
    """Create mining loot and its planet relation, then seed the supplied resource catalogue."""

    session_loot_type = sa.Enum(
        "E", "O", "PICK_UP", name="session_loot_type"
    )
    op.create_table(
        "session_loot",
        sa.Column(
            "id",
            sa.Uuid(),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("type", session_loot_type, nullable=False),
        sa.Column("resource_id", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "session_loot_planet",
        sa.Column("planet_id", sa.Uuid(), nullable=False),
        sa.Column("session_loot_id", sa.Uuid(), nullable=False),
        sa.ForeignKeyConstraint(
            ["planet_id"], ["planet.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["session_loot_id"], ["session_loot.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("planet_id", "session_loot_id"),
    )
    loot_table = sa.table(
        "session_loot",
        sa.column("resource_id", sa.Uuid()),
        sa.column("type", session_loot_type),
        sa.column("created_at", sa.DateTime(timezone=True)),
    )
    op.bulk_insert(
        loot_table,
        [
            {
                "resource_id": UUID(resource_id),
                "type": loot_type,
                "created_at": datetime(2026, 11, 28, tzinfo=timezone.utc),
            }
            for resource_id, loot_type in SESSION_LOOT
        ],
    )



def downgrade() -> None:
    """Drop the mining loot relation, table, and enum."""

    op.drop_table("session_loot_planet")
    op.drop_table("session_loot")
    sa.Enum(name="session_loot_type").drop(op.get_bind(), checkfirst=True)

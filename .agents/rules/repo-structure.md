# Repository structure

Monorepo managed by Nx 23 with npm workspaces (`apps/*`, `packages/*`). Root package: `@em-app/source`. Node 24 is required (`.nvmrc`, `engines`).

## Apps

- `apps/api`: Python backend (not an npm workspace package), managed with `uv`, `pytest`, and `alembic`. Code under `src/api/`:
  - `api/v1/`: controllers (HTTP boundary) and routers (`router.py`, `mining_router.py`).
  - `services/`: business logic, one class per domain service.
  - `db/repositories/`: persistence, used only by their dedicated service.
  - `db/models/`: SQLAlchemy models, one per file.
  - `migrations/versions/`: Alembic migrations, numbered `000_`, `001_`, and so on.
  - Layering: controller -> service -> repository -> PostgreSQL. See `AGENTS.md`.
- `apps/client`: React + Vite frontend.
  - `src/api/generated/`: Orval output, never edit by hand (see `api-codegen.md`).
  - `src/api/mutator/`: axios instance used by generated code.
  - `src/modules/`: feature modules (`itemEdit`, `refinage`, `runningTransactions`, `stockMovement`, `valuationSummary`).
  - `src/pages/`, `src/layouts/`, `src/router/`, `src/shared/`, `src/i18n/`.

## Packages

- `packages/form-rhf`: form stack (`GenericForm`, `ModalForm`, RHF field components, `FormButtonsSection`). Required for all forms.
- `packages/ui`: shared Radix-based UI components.
- `packages/utils`: date and string helpers.
- `packages/workers`: worker code (currently `chat`).

## Tooling

- Run tasks through Nx (`npx nx run <project>:<target>`), for example `api:test`, `client:typecheck`, `client:lint`. The API test target itself runs `uv run pytest --ignore=tests/integration`. Integration tests use `docker/test/run-integration.sh`.
- Dependency manifests: `package.json` at the root, `project.json` for `apps/api`.
- Docker files are in `docker/` (`dev`, `prod`, `test`).

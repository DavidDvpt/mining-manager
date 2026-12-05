<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

# General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

# Code documentation

- Every new or modified function and method must have a concise docstring describing its responsibility, important inputs and validation rules, side effects, and return value when applicable.
- Keep the documentation close to the implementation and update it whenever the function's behavior changes.

# Frontend forms

- Every application form must be built with `GenericForm`.
- Form fields must use the shared React Hook Form components (`InputRHF`, `CheckboxRHF`, and equivalent shared RHF field components) so values and validation remain in the form context.
- Every form must use a Zod schema through `GenericForm` for input validation.
- Form actions must use `FormButtonsSection`; do not create ad-hoc submit or cancel button rows.
- Split complex forms into one component per logical subsection and keep each subsection focused on its own fields and validation display.

# Reuse before extension

- Before adding a function, helper, service method, repository query, or API endpoint, search the existing services, repositories, controllers, generated client, and shared helpers for an equivalent capability.
- Prefer reusing or extending the existing domain-owned implementation over introducing a parallel abstraction or endpoint.
- Preserve the existing OpenAPI surface when it already supports the use case; add a new endpoint only when the existing contract cannot support the requirement.
- After every API endpoint addition or modification, run `npm run api:update` from the workspace root to regenerate the frontend client with Orval and run the client typecheck. Use the generated OpenAPI client and types in the frontend.

<!-- nx configuration end-->

# JavaScript, TypeScript, and React readability

- Leave a blank line after the imports before the first declaration or component.
- Separate logical blocks inside functions and components with a blank line. Group related statements, such as state declarations, derived values, and event handlers.
- Leave at least one blank line before and after each built-in React hook call, including `useState`, `useEffect`, and `useMemo`. A single blank line can separate two consecutive hook calls.
- Leave a blank line before the render `return` of a React component with a block body.
- Keep code easy to read by using descriptive names and straightforward control flow. When a React component file becomes hard to scan, extract focused helpers or split distinct UI sections into smaller components.

# Repository Architecture

## Backend API layering

The main backend API lives in `apps/api` and is organized into three layers:

- **Controllers**: HTTP/API boundary. They handle request parsing, authentication and authorization checks, access control, response serialization, and HTTP-specific errors. They must not contain business logic.
- **Services**: business layer. All business rules, use cases, orchestration, and business validations belong here. Services may call repositories but must not depend on HTTP framework details. Each service has a strict business-domain scope and must not take over another service's responsibilities. For example, the session service must never manage session lines; it must delegate that work to the dedicated session-line service.
- **Repositories**: persistence layer. They contain only database-related concerns, including PostgreSQL queries, persistence mapping, and database transactions. They must not contain business rules.

The dependency direction is:

```text
controller -> service -> repository -> PostgreSQL
```

Do not reverse these dependencies. Controllers should not access the database directly, repositories should not decide business behavior, and services should remain independent from HTTP concerns. A cross-domain workflow must use the service responsible for each domain and must never bypass it by calling its repository directly.

## Service and repository ownership

- Services and repositories must always be implemented as classes. Do not add domain services or repositories as standalone functions.
- A repository may only be used by its dedicated service. For example, `LotRepository` is used exclusively by `LotService`; another service must go through `LotService` instead of importing or calling `LotRepository` directly.
- Every service method and repository method must belong to the domain that owns the behavior or query. Lot-related business rules and persistence queries belong in the lot service/repository; session-line behavior belongs in the session-line service/repository. Do not place a lot query or service operation in the session-line domain, or vice versa.

## Database models

Database models live under `apps/api/src/api/db/models` with one model per file.
The `models/__init__.py` file exports the models in that directory, while
`db/__init__.py` exposes database infrastructure such as `Base`. Each package's
`__init__.py` must only expose the public API of its own directory.

## Database migrations

Database migrations use a zero-padded incremental numeric prefix:

- `000_<description>` is the initial database schema migration.
- Later migrations increment the prefix: `001_<description>`, `002_<description>`, and so on.

Migration numbers must be unique, strictly incremental, and must never be reused. The descriptive suffix should briefly state the schema change.

# API client generation (Orval)

The frontend API client and its TypeScript types are generated from the backend OpenAPI spec by Orval. Never edit files in `apps/client/src/api/generated/` by hand.

## Mandatory rule

Whenever you change a backend endpoint, route, request or response schema, or any Pydantic/serialization model exposed by `apps/api`, you MUST regenerate the client and update the types by running the update script from the repository root:

```sh
npm run api:update
```

This runs `orval --config apps/client/orval.config.ts` (`api:generate`), then `npx nx run client:typecheck`. Run it after the backend change is in place, not before.

## Requirements

- The backend must be reachable. Orval reads `${VITE_API_BASE_URL or /api/v1}/openapi.json` through the dev server (default `http://127.0.0.1:5173`). Override with `ORVAL_OPENAPI_URL`, `VITE_PROXY_TARGET`, or `VITE_API_BASE_URL` if needed. Start the API and dev proxy first (see `docker/dev`).
- If the spec cannot be fetched, stop and report the error. Do not hand-write types to work around it.
- Commit the regenerated `apps/client/src/api/generated/` together with the backend change.

## After regeneration

- The typecheck step must pass. Fix call sites that break against the new types in the client, not in the generated files.
- Do not regenerate for frontend-only changes.

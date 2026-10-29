# Backend

_Backstage_'s backend is a JSON REST API written in _TypeScript_ with _Express_, following a DAO/VO model. It connects to the PostgreSQL [database](../database/README.md) through a `pg` connection pool and runs every request as the calling user, so the row level security policies apply.

See the [API Reference](./API_REFERENCE.md) for the endpoints.

## Structure

| Path                        | Contents                                                                    |
| --------------------------- | --------------------------------------------------------------------------- |
| `src/app.ts`                | Builds the _Express_ app (Vercel's entry point).                            |
| `src/dev.ts`                | Starts the app locally.                                                     |
| `src/routes/`               | API endpoints, grouped by resource.                                         |
| `src/middleware/`           | Code around the endpoints: token authentication, error-to-HTTP translation. |
| `src/services/`             | Operations that involve several tables.                                     |
| `src/tables/`               | One file per table: its VO, the DAO interface and the exported DAO.         |
| `src/tables/impl/postgres/` | PostgreSQL implementations of the DAOs.                                     |
| `src/utils/`                | SQL helpers shared by the DAO implementations.                              |
| `src/lib/`                  | Shared infrastructure: database connection pool, _Supabase_ client.         |
| `tests/`                    | _Vitest_ tests: database setup, constraints, queries and RLS.               |

## Setup

Set up the [database](../database/README.md) first.

1. Install the dependencies: `pnpm install`.
2. Copy `.env.example` to `.env` (never commit it) and fill in:
   - `DATABASE_URL`: connection string of the `backstage_dev` role.
   - `SUPABASE_URL`: Supabase → Connect.
   - `SUPABASE_SECRET_KEY`: Supabase → Project Settings → API keys.
3. Start the API with `pnpm dev`. It listens on `http://localhost:3000`.

## Tests

Tests run against the `sisinf_tests` schema with the `backstage_tests` role. Set its connection string in `tests/.env`, then run `pnpm test`.

Every test sequence is rolled back, so the database is left unchanged. The tests schema is meant to hold throwaway data anyway, and dropping its tables before a test session is recommended.

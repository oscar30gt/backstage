# Backend

_Backstage_'s backend is a JSON REST API written in _TypeScript_ with _Express_, following a DAO/VO model. It connects to the PostgreSQL [database](../database/README.md) through a `pg` connection pool. The DAOs only read and write rows: who can do what is checked by the middleware and the routes.

See the [API Reference](./API_REFERENCE.md) for the endpoints.

## Structure

| Path                        | Contents                                                                    |
| --------------------------- | --------------------------------------------------------------------------- |
| `src/app.ts`                | Builds the _Express_ app (Vercel's entry point).                            |
| `src/dev.ts`                | Starts the app locally.                                                     |
| `src/routes/`               | API endpoints, one file per path: `/api/users/me` is `users/me/index.ts`.   |
| `src/middleware/`           | Code around endpoints: auth, admin check, CORS, error-to-HTTP translation.  |
| `src/tables/`               | One file per table: its VO, the DAO interface and the exported DAO.         |
| `src/tables/impl/postgres/` | PostgreSQL implementations of the DAOs.                                     |
| `src/utils/`                | SQL helpers shared by the DAO implementations.                              |
| `src/lib/`                  | Shared infrastructure: database connection pool, _Supabase_ client.         |
| `tests/`                    | _Vitest_ tests: database setup, DAOs, seed and one file per API section.    |

## Setup

Set up the [database](../database/README.md) first.

1. Install the dependencies: `pnpm install`.
2. Copy `.env.example` to `.env` (never commit it) and fill in:
   - `DATABASE_URL`: connection string of the `backstage_dev` role.
   - `SUPABASE_URL`: Supabase → Connect.
   - `SUPABASE_SECRET_KEY`: Supabase → Project Settings → API keys.
3. Start the API with `pnpm dev`. It listens on `http://localhost:3000`.

## Tests

Tests run on a local PostgreSQL with PostGIS, as its superuser. Put its password in `tests/.env`, then run `pnpm test`:

```
LOCAL_POSTGRES_SUPERUSER_PASSWORD=my_password
```

Each test file builds its own database, `BACKSTAGE-TEST-<file>`, from the [database](../database/README.md) scripts: `init/schemas.sql`, `ddl.sql` on `sisinf_dev` and, only for `seed.test.ts`, `seed.sql`. The files run in parallel. The app connects as `postgres` but works as `backstage_dev`, so it has the same privileges as in production. Supabase Auth is mocked (`tests/utils/supabase-mock.ts`): a token is the auth id of its account.

Roles belong to the whole server, so `init/roles.sql` runs once before all the files. Everything is dropped at the end: the databases after their file, the roles after the run.

If a previous run crashed and left something behind:

- A test database is dropped and built again: it only ever holds test data.
- A role makes every test skip, as it may not belong to the tests (`backstage_app` and `backstage_dev` are the real role names). Run `pnpm test --drop-roles` to drop the roles first.

| File                         | Tests                                                         |
| ---------------------------- | ------------------------------------------------------------- |
| `setup.test.ts`              | The init scripts, `ddl.sql` and the privileges of each role.  |
| `dao-*.test.ts`              | Every method of each DAO.                                     |
| `seed.test.ts`               | `seed.sql`, through its verification table.                   |
| `api-*.test.ts`              | One section of the [API Reference](./API_REFERENCE.md) each.  |

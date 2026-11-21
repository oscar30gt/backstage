# Backend

_Backstage_'s backend is a JSON REST API written in _TypeScript_ with _Express_, following a DAO/VO model internally. It connects to a PostgreSQL [database](../database/README.md) through a `pg` connection pool. The DAOs only read and write rows: who can do what is checked by the middleware and the routes.

See the [API Reference](./API_REFERENCE.md) to learn more about the endpoints.

## Structure

| Path                             | Contents                                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `src/app.ts`                     | Builds the _Express_ app (Vercel's entry point).                                                                    |
| `src/dev.ts`                     | Starts the app locally.                                                                                             |
| `src/routes/`                    | API endpoints, structured the same way as the API paths: `/api/users/me` is `users/me/index.ts`.                    |
| `src/middleware/`                | Code around endpoints: auth, admin check, CORS, error-to-HTTP translation.                                          |
| `src/persistence/database.ts`    | `Database` and `Transaction`: the database that runs the transactions given to the DAOs.                            |
| `src/persistence/errors.ts`      | `DatabaseError`s: data that cannot be stored (missing reference, missing value, invalid value).                     |
| `src/persistence/tables/`        | One file per table: its VO, the DAO interface and the exported DAO.                                                 |
| `src/persistence/impl/postgres/` | PostgreSQL implementations: `database.ts`, `errors.ts`, the DAOs (`tables/`) and their SQL helpers (`utils/`).      |
| `src/lib/`                       | Shared infrastructure: _Supabase_ client, list of genres.                                                           |
| `tests/`                         | _Vitest_ tests: database setup, DAOs, seed and one file per API section.                                            |

## Setup

The database you are going to connect to must have been set up following the following [guide](../database/README.md). Then, in the backend folder:

1. Install the dependencies: `pnpm install`.
2. Copy `.env.example` to `.env` (never commit it) and fill in:
    - `DATABASE_URL`: connection string of the `backstage_dev` role.
    - `SUPABASE_URL`: Supabase → Connect.
    - `SUPABASE_SECRET_KEY`: Supabase → Project Settings → API keys.
    - `CORS_ORIGINS`: comma-separated list of origins allowed to call the API. For local development, `http://localhost:3001` is enough.
3. Start the API with `pnpm dev`. It listens on `http://localhost:3000`.

## Tests

Tests run on a local PostgreSQL with PostGIS, connected as the superuser. Put its password in `tests/.env`, then run `pnpm test`:

```
LOCAL_POSTGRES_SUPERUSER_PASSWORD=my_password
```

Each test file builds its own database, `BACKSTAGE-TEST-<file>`, from the [database](../database/README.md) scripts: `init/schemas.sql`, `ddl.sql` and `genre_affinity.sql` on `sisinf_dev`. Due to this, files can run in parallel. The app connects as `postgres` but works as `backstage_dev`, so it has the same privileges as in production. Supabase Auth is mocked (`tests/utils/supabase-mock.ts`) using a fake implementation: a token is the auth id of its account.

Roles belong to the whole server, so `init/roles.sql` runs once before all the files. Everything is dropped at the end: the databases after their file, the roles after the run.

If a previous run crashed and left something behind:

- A test database is dropped and built again.
- A role makes every test skip, as it may not belong to the tests. Run `pnpm test --drop-roles` to drop the roles first.

| File             | Tests                                                                       |
| ---------------- | --------------------------------------------------------------------------- |
| `setup.test.ts`  | The init scripts, `ddl.sql`, `genre_affinity.sql` and the role privileges.  |
| `dao-*.test.ts`  | Every method of each DAO.                                                   |
| `seed.test.ts`   | `seed.sql`, through its verification table.                                 |
| `genres.test.ts` | The genres of the backend, the database and the frontend are the same list. |
| `api-*.test.ts`  | One section of the [API Reference](./API_REFERENCE.md) each.                |

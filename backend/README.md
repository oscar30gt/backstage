# Backend

_Backstage_'s backend is written in _TypeScript_ on _Node.js_ and follows a DAO/VO model. It connects to the PostgreSQL [database](../database/README.md) through a `pg` connection pool, running every request as a given user so that the row level security policies apply.

## Structure

- `src/database.ts` contains the `Database` class: the connection pool and the transactions run on behalf of a user (`Database.asUser()`) or an anonymous visitor (`Database.asAnonymous()`).
- `src/tables/` contains one file per table, with its VO, the DAO interface and the exported DAO instance. The PostgreSQL implementations are in `src/tables/impl/postgres/`.
- `src/daoError.ts` contains `DAOError` and `DuplicateError`, raised by the DAOs when asked to create a row that already exists.
- `src/utils/` contains the SQL helpers shared by the DAO implementations.
- `src/services/` contains the operations that involve several tables.
- `src/main.ts` is an example script that uses the pool. It works with the data from `database/src/seed.sql`.
- `tests/` contains the _Vitest_ tests: database setup, constraints, queries and row level security.

## Setup

Requires the database to be set up first (see `../database/README.md`).

1. Install the dependencies: `pnpm install`.
2. Copy `.env.example` to `.env` and fill in the `DATABASE_URL` with the `backstage_dev` role. Never commit `.env`.
3. Run the example script: `pnpm main`.

## Tests

Tests run against the `sisinf_tests` schema with the `backstage_tests` role. Set its connection string in `.tests.env`, then run:

```
pnpm test
```

Every test sequence is rolled back, so the database is not modified. This is only a good practice, but not a requirement, since the tests schema is meant to be polluted with test data.

Dropping the tables before a tests session is recommended.

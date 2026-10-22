# Database

_Backstage_ uses a PostgreSQL database hosted on Supabase. The database is structured in three schemas, each with its own purpose and permissions. The schemas are designed to separate production, development, and testing environments.

## Database Structure

### Entity Relationship Diagram

![ERD](./docs/entity-relationship.png)

### Relational Diagram

![RD](./docs/relational.png)

### Schemas and Roles

| Schema         | Role              | Tables Owner      | Can do                  |
| -------------- | ----------------- | ----------------- | ----------------------- |
| `sisinf_app`   | `backstage_app`   | `postgres`        | Production. Rows only.  |
| `sisinf_dev`   | `backstage_dev`   | `postgres`        | Development. Rows only. |
| `sisinf_tests` | `backstage_tests` | `backstage_tests` | Tests. Anything.        |

`postgres` owns the schemas and is the only one that changes the structure of `app` and `dev`.

## Setup (src/init and src/tables)

Requires PostGIS enabled in the `extensions` schema (Supabase: Database > Extensions).

Run once, as `postgres`:

1. Run `init/roles.sql`.
2. Set the passwords (if needed): `ALTER ROLE <role> PASSWORD '...';`.
3. Run `init/schemas.sql`.

### For App and Dev

`postgres` owns the tables; `backstage_app` and `backstage_dev` can only read and write rows.

1. Stay as `postgres` and choose the schema: `SET search_path TO <schema>, extensions;`.
2. Run `tables/ddl.sql`, then `tables/policies.sql`.
3. Optionally, run `seed.sql` on the dev schema to test that everything works.

### For Tests

`backstage_tests` owns the tables. RLS is forced, so the policies apply to it too.

1. Switch to it: `SET ROLE backstage_tests`, then, `SET search_path TO sisinf_tests, extensions;`. This will not be needed when connecting as `backstage_tests`.
2. Run `tables/ddl.sql`, then `tables/policies.sql`.
3. Optionally, run `seed.sql` as `postgres`, since it needs to bypass RLS. If you used `SET ROLE`, go back with `RESET ROLE;` (the `search_path` is kept).

## Row Level Security (RLS)

RLS is enabled on every backstage table. It is enforced for every role (except postgres), including the owner. The policies are defined in `tables/policies.sql`.

## Starting again

`drop.sql` drops every entity in the current schema. Only runs on `sisinf_tests`, as `backstage_tests`.

It is recommended to drop everything before any tests session.

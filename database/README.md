# Database

_Backstage_ uses a PostgreSQL database hosted on Supabase. The database is structured in two schemas with the same tables, each with its own role. They separate production data from development data.

## Database Structure

### Entity Relationship Diagram

![ERD](./docs/ER-diagram.png)

### Relational Diagram

![RD](./docs/relational-diagram.png)

### Schemas and Roles

| Schema       | Role            | Tables Owner | Can do                  |
| ------------ | --------------- | ------------ | ----------------------- |
| `sisinf_app` | `backstage_app` | `postgres`   | Production. Rows only.  |
| `sisinf_dev` | `backstage_dev` | `postgres`   | Development. Rows only. |

`postgres` owns the schemas and is the only one that changes their structure.

The backend tests build these same scripts on a local Postgres, in a throwaway database per test file (see the [backend README](../backend/README.md#tests)).

## Setup (src/init and src/ddl.sql)

Requires PostGIS enabled in the `extensions` schema (Supabase: Database > Extensions).

Run once, as `postgres`:

1. Run `init/roles.sql`.
2. Set the passwords (if needed): `ALTER ROLE <role> PASSWORD '...';`.
3. Run `init/schemas.sql`.

### Tables

`postgres` owns the tables; `backstage_app` and `backstage_dev` can only read and write rows.

1. Stay as `postgres` and choose the schema: `SET search_path TO <schema>, extensions;`.
2. Run `ddl.sql`.
3. Optionally, run `seed.sql` on the dev schema to test that everything works. It refuses to run on production.

### Pictures (src/storage.sql)

Pictures (profile pictures, post banners...) live in Supabase Storage, not in the schemas: one public `images` bucket, with a folder per user named after its auth id. Anyone can list them; only the owner can change its folder.

Run `storage.sql` once, as `postgres`. It creates the bucket and its policies.

## Starting again

`drop.sql` drops every entity in the current schema. Only runs on `sisinf_dev`, never on production.

# Database

_Backstage_ uses a PostgreSQL database hosted on Supabase. The database is structured in three schemas, each with its own purpose and permissions. The schemas are designed to separate production, development, and testing environments.

## Database Structure

### Entity Relationship Diagram

![ERD](./docs/entity-relationship.png)

### Relational Diagram

![RD](./docs/relational.png)

### Schemas and Roles

| Schema         | Role              | Can do                       |
|----------------|-------------------|------------------------------|
| `sisinf_app`   | `backstage_app`   | Production. Rows only.       |
| `sisinf_dev`   | `backstage_dev`   | Development. Rows only.      |
| `sisinf_tests` | `backstage_tests` | Tests. Anything.             |

`postgres` owns the schemas and is the only one that changes the structure of `app` and `dev`.

## Setup (src/setup)

Requires PostGIS enabled in the `extensions` schema (Supabase: Database > Extensions).

In the SQL Editor, as `postgres`:

1. Run `01_roles.sql`.
2. Set the passwords (separate query, never saved):
   `ALTER ROLE backstage_app PASSWORD '...';` (same for `backstage_dev` and `backstage_tests`).
3. Run `02_schemas.sql`.
4. Create the tables:
   - `sisinf_app`: `SET search_path TO sisinf_app, extensions;` + `03_ddl.sql`
   - `sisinf_dev`: `SET search_path TO sisinf_dev, extensions;` + `03_ddl.sql`
   - `sisinf_tests`: `SET search_path TO sisinf_tests, extensions;` + `03_ddl.sql`

> Tests is a sandbox where tables are meant to be dropped once the tests are done. 

## Starting again

`drop.sql` drops every table. Separated from the main setup scripts for security reasons. 
Can be run on `sisinf_tests` or `sisinf_dev` (never production) by `postgres`.
Then run `03_ddl.sql` and `04_seed.sql` again.
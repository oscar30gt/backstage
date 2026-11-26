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

## Setup (src/init, src/ddl.sql and src/genre_affinity.sql)

Requires PostGIS enabled in the `extensions` schema (Supabase: Database > Extensions).

Run once, as `postgres`:

1. Run `init/roles.sql`.
2. Set the passwords (if needed): `ALTER ROLE <role> PASSWORD '...';`.
3. Run `init/schemas.sql`.

### Tables

`postgres` owns the tables; `backstage_app` and `backstage_dev` can only read and write rows.

Genres are not free text: `posts.genre` and `genre_affinity.genre` use the `genre` domain, which only accepts the 22 genres of the app, written as they are shown, e.g. `Hip-Hop` (`genre_values()`). The same list is in `backend/src/lib/genres.ts` and `frontend/lib/genres.ts`, and a backend test checks that the three match.

The recommendations live in the database too: `genre_affinity` keeps one weight per user and genre, always summing 100 for each user, created at sign up from its 3 favorite genres. The triggers of `likes`, `wanna_go` and `been` (`on_like_change`, `on_wanna_go_change` and `on_been_change`, in `genre_affinity.sql`) raise the genre of the post by 1, 2 or 3 when one is added and lower it the same when it is removed, through `adjust_genre_affinity`, which scales the weights back to 100. No code outside the database changes them.

Blocks are rows of `blocked` (`username` blocks `blocked`). They are not enforced by the database: the DAOs of the backend hide the content of the users in a block in the same queries that read it (`notBlockedBy` and `notBlockedEither`, in `backend/src/persistence/impl/postgres/utils/moderation.ts`).

1. Stay as `postgres` and choose the schema: `SET search_path TO <schema>, extensions;`.
2. Run `ddl.sql`.
3. Run `genre_affinity.sql`: the functions and triggers of the recommendations.
4. Optionally, run `seed.sql` on the dev schema to test that everything works. It refuses to run on production.
5. Optionally, run `data.sql` with `psql` from `data/` (instead of `seed.sql`): it fills the tables with the CSV files of that folder.

### Pictures (src/storage.sql)

Pictures (profile pictures, post banners...) live in Supabase Storage, not in the schemas: one public `images` bucket, with a folder per user named after its auth id. Anyone can list them; only the owner can change its folder.

Run `storage.sql` once, as `postgres`. It creates the bucket and its policies.

The picture of the users shown as not found (the users that block whoever asks, see the Blocks section of the [API Reference](../backend/API_REFERENCE.md#blocks)) is `user-not-found.webp`, at the root of the bucket. Upload it by hand, once per project.

## Starting again

`drop.sql` drops every entity in the current schema. Only runs on `sisinf_dev`, never on production.

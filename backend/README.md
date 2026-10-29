# Backend

_Backstage_'s backend is written in _TypeScript_ on _Node.js_ and follows a DAO/VO model. It connects to the PostgreSQL [database](../database/README.md) through a `pg` connection pool, running every request as a given user so that the row level security policies apply.

## Development

### Structure

- `src/app.ts` builds the _Express_ app (Vercel's entry point) and `src/dev.ts` starts it locally.
- `src/routes/` contains the API endpoints, grouped by resource.
- `src/middleware/` contains the code that runs around the endpoints, such as authenticating the user from the token or translating errors into HTTP responses.
- `src/services/` contains the operations that involve several tables.
- `src/tables/` contains one file per table, with its VO, the DAO interface and the exported DAO instance. The PostgreSQL implementations are in `src/tables/impl/postgres/`.
- `src/utils/` contains the SQL helpers shared by the DAO implementations.
- `src/lib/` contains the shared infrastructure, such as the database connection pool and the _Supabase_ client.
- `tests/` contains the _Vitest_ tests: database setup, constraints, queries and row level security.

### Setup

Requires the database to be set up first (see `../database/README.md`).

1. Install the dependencies: `pnpm install`.
2. Copy `.env.example` to `.env` and fill in the `DATABASE_URL` with the `backstage_dev` role. Never commit `.env`.
3. Also set `SUPABASE_URL` (Supabase → Connect) and `SUPABASE_PUBLISHABLE_KEY` (Supabase → Project Settings → API keys).
4. Start the API: `pnpm dev`. It listens on `http://localhost:3000`.

### Tests

Tests run against the `sisinf_tests` schema with the `backstage_tests` role. Set its connection string in `tests/.env`, then run:

```
pnpm test
```

Every test sequence is rolled back, so the database is not modified. This is only a good practice, but not a requirement, since the tests schema is meant to be polluted with test data.

Dropping the tables before a tests session is recommended.

## API Reference

### Authentication

The token is the Supabase session token obtained in the frontend, sent as `Authorization: Bearer <token>`.

- Endpoints marked 🔑 require it, and answer `401` without it.
- On public endpoints it is optional: with it, the request runs as that user; without it, as an anonymous visitor. Leave it out when it is not needed, since checking it costs a call to Supabase.
- A token that is sent but invalid or expired is always rejected with `401`.

### Users

Endpoints for user-related operations. The user is identified by its `username`, which is unique and cannot be changed. The `username` is set at sign up, and the `name` and `avatar` can be changed later.

<details>
<summary>Sign up — <code>POST /api/users</code> 🔑</summary>

Creates the profile of a user that just signed up in Supabase Auth. Called once per user, right after the sign up.

##### Body

```json
{
	"username": "string",
	"name": "string",
	"avatar": "string | null"
}
```

`username` and `name` are required. A `username` is 3 to 30 lowercase letters, digits or underscores, and cannot be changed later. `avatar` is optional: non-empty text, or `null` (the default).

##### Response

`201` with the created user, `400` if a field is missing or not valid, or `409` if the username is taken or the user already signed up.

```json
{
	"user": {
		"username": "string",
		"name": "string",
		"avatar": "string | null"
	}
}
```

</details>

<details>
<summary>Get a user — <code>GET /api/users/:username</code></summary>

The public profile of a user.

##### Response

`200` with the user, or `404` if there is no such user.

```json
{
	"user": {
		"username": "string",
		"name": "string",
		"avatar": "string | null"
	}
}
```

</details>

<details>
<summary>Get my profile — <code>GET /api/users/me</code> 🔑</summary>

The profile of the user that owns the token.

##### Response

`200` with the user, or `404` if the user has not signed up yet.

```json
{
	"user": {
		"username": "string",
		"name": "string",
		"avatar": "string | null"
	}
}
```

</details>

<details>
<summary>Edit my profile — <code>PATCH /api/users/me</code> 🔑</summary>

Changes the name and/or the avatar of the user that owns the token. Only the fields sent are changed.

##### Body

At least one of the fields.

```json
{
	"name": "string",
	"avatar": "string | null"
}
```

`avatar` is non-empty text, or `null` to remove it.

##### Response

`200` with the updated user, `400` if no field is sent, `name` is empty or `avatar` is not valid, or `404` if the user has not signed up yet.

```json
{
	"user": {
		"username": "string",
		"name": "string",
		"avatar": "string | null"
	}
}
```

</details>

<details>
<summary>Replace my profile — <code>PUT /api/users/me</code> 🔑</summary>

Replaces every editable field of the profile of the user that owns the token. Fields not sent are set to `null`.

##### Body

Same fields as `PATCH`, all expected. `name` cannot be `null`, so leaving it out is an error. A missing `avatar` removes it.

##### Response

`200` with the updated user, `400` if `name` is missing (`{ "error": "name is required" }`) or empty, or `avatar` is not valid, or `404` if the user has not signed up yet.

```json
{
	"user": {
		"username": "string",
		"name": "string",
		"avatar": "string | null"
	}
}
```

</details>

<details>
<summary>Delete my profile — <code>DELETE /api/users/me</code> 🔑</summary>

Deletes the profile of the user that owns the token, along with everything that depends on it (settings, artist profile, posts, comments, follows...), and also deletes its Supabase Auth account. If the account cannot be deleted, nothing is deleted.

If the user has no profile yet, only the Supabase Auth account is deleted. The frontend uses this to discard the account Supabase creates when someone logs in with Google or Spotify without having signed up.

##### Response

`200`.

```json
{
	"message": "User deleted successfully"
}
```

</details>

<details>
<summary>Search users — <code>GET /api/users</code></summary>

Lists users sorted by username, one page at a time.

##### Query parameters

All optional.

- `q`: text that the username or the name must contain, ignoring case. Without it, every user is listed.
- `limit`: users per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after`: the `nextCursor` of the previous page, to get the next one.
- `includeBanned`: `true` to also list banned users. Default `false`.

##### Response

`200`, or `400` if `limit` is not an integer, `includeBanned` is not `true` or `false`, or a parameter is repeated.

```json
{
	"users": [
		{
			"username": "string",
			"name": "string",
			"avatar": "string | null"
		}
	],
	"nextCursor": "string | null"
}
```

`nextCursor` is `null` on the last page.

</details>

### Errors

Every error is returned as `{ "error": "message" }` with one of these status codes:

| Code | Meaning                                                |
| ---- | ------------------------------------------------------ |
| 400  | Missing or invalid body, query parameters or values    |
| 401  | Missing, invalid or expired token                      |
| 403  | Not allowed by the row level security policies         |
| 404  | Not found: the user, or the endpoint itself            |
| 409  | The username or the auth account is already registered |
| 500  | Unexpected error (logged on the server)                |

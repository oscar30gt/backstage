# API Reference

The _Backstage_ API is a JSON REST API served under `/api` (`http://localhost:3000/api` locally).

## Authentication

Many endpoints require a valid Supabase session token to identify the user making the request. The session token is obtained in the frontend and sent as `Authorization: Bearer <token>` in the request headers.

On public endpoints, authorization is not needed and will be ignored if present. 

> Endpoints marked 🔑 require it, and answer `401` without it, or with an invalid token.

## Endpoints

- [Users](#users)

### Users

Endpoints for user-related operations. The user is identified by its `username`, which is unique and cannot be changed. The `username` is set at sign up, and the `name` and `avatar` can be changed later.

<details>
<summary>Sign up — <code>POST /api/users</code> 🔑</summary>

Creates the profile of a user that just signed up in Supabase Auth. Called once per user, right after the sign up.

#### Body

```json
{
	"username": "string",
	"name": "string",
	"avatar": "string | null"
}
```

`username` and `name` are required. A `username` is 3 to 30 lowercase letters, digits or underscores, and cannot be changed later. `avatar` is optional: non-empty text, or `null` (the default).

#### Response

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

#### Response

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

#### Response

`200` with the user, or `404` if the user has not signed up yet.

```json
{
	"user": {
		"username": "string",
		"name": "string",
		"avatar": "string | null",
		"artistRequest": "pending | accepted | null"
	}
}
```

</details>

<details>
<summary>Request an artist profile — <code>POST /api/users/me/artist-request</code> 🔑</summary>

Records a request for an artist profile. The user does not become an artist automatically;
an administrator must review and accept the request later.

The response is `200` with the pending request, `404` if the user has not signed up yet,
or `409` if a request was already submitted or accepted.

```json
{
	"user": {
		"username": "string",
		"name": "string",
		"avatar": "string | null",
		"artistRequest": "pending"
	}
}
```

</details>

<details>
<summary>Edit my profile — <code>PATCH /api/users/me</code> 🔑</summary>

Changes the name and/or the avatar of the user that owns the token. Only the fields sent are changed.

#### Body

At least one of the fields.

```json
{
	"name": "string",
	"avatar": "string | null"
}
```

`avatar` is non-empty text, or `null` to remove it.

#### Response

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

#### Body

Same fields as `PATCH`, all expected. `name` cannot be `null`, so leaving it out is an error. A missing `avatar` removes it.

#### Response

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

#### Response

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

#### Query parameters

All optional.

- `q`: text that the username or the name must contain, ignoring case. Without it, every user is listed.
- `limit`: users per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after`: the `nextCursor` of the previous page, to get the next one.
- `includeBanned`: `true` to also list banned users. Default `false`.

#### Response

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

## Errors

Every error is returned as `{ "error": "message" }` with its HTTP status code.

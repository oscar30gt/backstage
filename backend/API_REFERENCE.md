# API Reference

The _Backstage_ API is a JSON REST API served under `/api` (`http://localhost:3000/api` locally).

## Authentication

Many endpoints require a valid Supabase session token to identify the user making the request. The session token is obtained in the frontend and sent as `Authorization: Bearer <token>` in the request headers.

On public endpoints, the session token is optional. Without it, they answer as to anyone. With it, admins see more (e.g. banned users), and an invalid token is answered with `401`.

> Endpoints marked 🔑 require users to be authenticated, and answer `401` without a session token, or with an invalid token. 🛡️ indicates only authenticated users with admin roles can access the endpoint, and answer `403` if the user is not an admin.

> Banned users act as if they were not logged in: endpoints that require authentication will answer `403` for banned users, and public endpoints answer them as to anyone.

Bodies are JSON, sent with `Content-Type: application/json`.

## Endpoints

- [Users](#users)
- [Moderation](#moderation)
- [Artist requests](#artist-requests)

### Users

Endpoints for user-related operations. The user is identified by its `username`, which is unique and cannot be changed. The `username` is set at sign up, and the `name`, `avatar` and `settings` can be changed later.

Anyone can see the public profile of a user (`username`, `name` and `avatar`). Admins also see its moderation flags (`isAdmin`, `banned`). Only the user itself sees its account: the public profile, `isAdmin` and its `settings`, a JSON object (`{}` by default, up to 4 KB) whose keys are chosen by the frontend. Its [artist request](#artist-requests) has its own endpoint.
<details>
<summary>Sign up — <code>POST /api/users</code> 🔑</summary>

Creates the profile of a user that just signed up in Supabase Auth. Called once per user, right after the sign up.

#### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

#### Body

```json
{
	"username": "string",
	"name": "string",
	"avatar": "string | null"
}
```

`username` and `name` are required. A `username` is 3 to 30 lowercase letters, digits or underscores, and cannot be changed later. A `name` is up to 50 characters. `avatar` is optional: non-empty text up to 2048 characters, or `null` (the default).

#### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatar": null
	}
}
```

#### Response codes

- `201`: the profile was created. Returns the public profile of the new user.
- `400`: a field is missing or not valid.
- `401`: missing or invalid token.
- `409`: the username is taken, or the user already signed up.

</details>

<details>
<summary>Get a user — <code>GET /api/users/:username</code></summary>

The public profile of a user. Banned users are only found by admins, which also get `isAdmin` and `banned`. The `settings` of the user are never returned.

#### Headers

- `Authorization: Bearer <token>` (optional): only needed by admins.

#### Parameters

- `username` (path): the username of the user.

#### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatar": "https://example.com/hugo.png"
	}
}
```

For admins, the user also has `"isAdmin": false` and `"banned": false` (or `true`).

#### Response codes

- `200`: the user was found. Returns its public profile, plus its moderation flags for admins.
- `401`: the token sent is invalid.
- `404`: there is no such user, or it is banned and the user making the request is not an admin.

</details>

<details>
<summary>Get my profile — <code>GET /api/users/me</code> 🔑</summary>

The account of the user that owns the token.

#### Headers

- `Authorization: Bearer <token>`

#### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatar": null,
		"isAdmin": false,
		"settings": { "theme": "dark" }
	}
}
```

#### Response codes

- `200`: returns the account of the user that owns the token.
- `401`: missing or invalid token.
- `403`: the account of the user making the request is banned.
- `404`: the user has not signed up yet.

</details>

<details>
<summary>Edit my profile — <code>PATCH /api/users/me</code> 🔑</summary>

Changes the name, the avatar and/or the settings of the user that owns the token. Only the fields sent are changed.

#### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

#### Body

At least one of the fields.

```json
{
	"name": "string",
	"avatar": "string | null",
	"settings": {}
}
```

`name` is up to 50 characters. `avatar` is non-empty text up to 2048 characters, or `null` to remove it.

`settings` is an object with only the keys being changed. Each first level key sent replaces the stored one as a whole (its value is not merged), and the keys not sent are kept. For example, with `{ "theme": "dark", "lang": "es" }` stored, sending `{ "theme": "light" }` leaves `{ "theme": "light", "lang": "es" }`. The merged settings must take up to 4 KB as JSON.

#### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatar": null,
		"isAdmin": false,
		"settings": { "theme": "light", "lang": "es" }
	}
}
```

#### Response codes

- `200`: the profile was changed. Returns the updated account.
- `400`: no field is sent, `name` is empty or too long, `avatar` is not valid or too long, or `settings` is not an object or would take more than 4 KB.
- `401`: missing or invalid token.
- `403`: the account of the user making the request is banned.
- `404`: the user has not signed up yet.

</details>

<details>
<summary>Delete my profile — <code>DELETE /api/users/me</code> 🔑</summary>

Deletes the profile of the user that owns the token (settings included), along with everything that depends on it (artist profile, posts, comments, follows...), and also deletes its Supabase Auth account. If the account cannot be deleted, nothing is deleted.

If the user has no profile yet, only the Supabase Auth account is deleted. The frontend uses this to discard the account Supabase creates when someone logs in with Google or Spotify without having signed up.

#### Headers

- `Authorization: Bearer <token>`

#### Response codes

- `204`: the profile and the Supabase Auth account were deleted. Returns nothing.
- `401`: missing or invalid token.
- `403`: the account of the user making the request is banned.

</details>

<details>
<summary>Search users — <code>GET /api/users</code></summary>

Lists users sorted by username, one page at a time. The parameters work the same for everyone, but banned users are only listed to admins, which also get `isAdmin` and `banned` for each user.

#### Headers

- `Authorization: Bearer <token>` (optional): only needed by admins.

#### Parameters

All optional, in the query.

- `q`: text that the username or the name must contain, ignoring case. Without it, every user is listed.
- `limit`: users per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after`: the `nextCursor` of the previous page, to get the next one.
- `banned`: `true` to list only banned users, `false` to list only users that are not banned. Without it, both are listed. As banned users are hidden from non-admins, `true` lists nobody to them, and `false` lists the same as without it.

#### Example response

```json
{
	"users": [
		{
			"username": "hugo",
			"name": "Hugo García Sánchez",
			"avatar": null
		},
		{
			"username": "marco",
			"name": "Marco Benavides Rubia",
			"avatar": null
		}
	],
	"nextCursor": "marco"
}
```

`nextCursor` is `null` on the last page. For admins, each user also has `isAdmin` and `banned`.

#### Response codes

- `200`: returns one page of users, and the cursor of the next page.
- `400`: `limit` is not an integer, `banned` is not `true` or `false`, or a parameter is repeated.
- `401`: the token sent is invalid.

</details>

<details>
<summary>Check a username — <code>GET /api/users/:username/username-available</code></summary>

Whether a username can be used to sign up, e.g. while it is being typed. The usernames of banned users and other special cases are taken too, even if their profiles are hidden.

#### Parameters

- `username` (path): the username to check.

#### Example response

```json
{
	"available": true
}
```

#### Response codes

- `200`: returns whether nobody has the username.
- `400`: the username is not 3 to 30 lowercase letters, digits or underscores.

</details>

### Moderation

Admins can ban users and give or remove the admin role. Banned users are hidden from the rest of the API, along with their content: only admins can still find them. They can still log in to Supabase, but the API acts as if they were not logged in (see [Authentication](#authentication)).

<details>
<summary>Ban a user — <code>POST /api/users/:username/ban</code> 🛡️</summary>

Bans the user with the given username.

#### Headers

- `Authorization: Bearer <token>`

#### Parameters

- `username` (path): the username of the user to ban.

#### Response codes

- `204`: the user was banned. Returns nothing.
- `401`: missing or invalid token.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is already banned.

</details>

<details>
<summary>Unban a user — <code>DELETE /api/users/:username/ban</code> 🛡️</summary>

Removes the ban of the user with the given username.

#### Headers

- `Authorization: Bearer <token>`

#### Parameters

- `username` (path): the username of the user to unban.

#### Response codes

- `204`: the ban was removed. Returns nothing.
- `401`: missing or invalid token.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is not banned.

</details>

<details>
<summary>Make a user admin — <code>POST /api/users/:username/admin</code> 🛡️</summary>

Gives the admin role to the user with the given username.

#### Headers

- `Authorization: Bearer <token>`

#### Parameters

- `username` (path): the username of the user to make admin.

#### Response codes

- `204`: the user is now an admin. Returns nothing.
- `401`: missing or invalid token.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is already an admin.

</details>

<details>
<summary>Remove an admin — <code>DELETE /api/users/:username/admin</code> 🛡️</summary>

Removes the admin role of the user with the given username. Admins can remove their own role.

#### Headers

- `Authorization: Bearer <token>`

#### Parameters

- `username` (path): the username of the admin.

#### Response codes

- `204`: the user is no longer an admin. Returns nothing.
- `401`: missing or invalid token.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is not an admin.

</details>

### Artist requests

Users ask admins for an artist profile through a request, stored in their account as `artistRequestDate` and `artistRequestStatus`. Request date indicates whether the user has asked for an artist profile (and when), and request status indicates whether the request is pending (`true`) or rejected (`false`).

When an admin accepts a request, the request is cleared and an empty artist profile is created, which the user fills later.

<details>
<summary>Get my request — <code>GET /api/users/me/artist-request</code> 🔑</summary>

The artist request of the user that owns the token.

#### Headers

- `Authorization: Bearer <token>`

#### Example response

```json
{
	"artistRequest": {
		"artistRequestDate": "2026-10-30T08:00:00.000Z",
		"artistRequestStatus": true
	}
}
```

#### Response codes

- `200`: returns the date and the status of the artist request of the user that owns the token.
- `401`: missing or invalid token.
- `403`: the account of the user making the request is banned.
- `404`: the user has not signed up yet.

</details>

<details>
<summary>Ask to be an artist — <code>POST /api/users/me/artist-request</code> 🔑</summary>

Makes a pending request, dated now, for the user that owns the token.

#### Headers

- `Authorization: Bearer <token>`

#### Example response

```json
{
	"artistRequest": {
		"artistRequestDate": "2026-10-30T08:00:00.000Z",
		"artistRequestStatus": true
	}
}
```

#### Response codes

- `201`: the request was made and is now pending. Returns the date and the status of the request.
- `401`: missing or invalid token.
- `403`: the account of the user making the request is banned.
- `404`: the user has not signed up yet.
- `409`: the user is already an artist, or already has a request (pending or rejected).

</details>

<details>
<summary>Delete my request — <code>DELETE /api/users/me/artist-request</code> 🔑</summary>

Removes the request of the user that owns the token, pending or rejected.

#### Headers

- `Authorization: Bearer <token>`

#### Response codes

- `204`: the request was deleted. Returns nothing.
- `401`: missing or invalid token.
- `403`: the account of the user making the request is banned.
- `404`: the user has not signed up yet.
- `409`: the user has no request.

</details>

<details>
<summary>Get a user's request — <code>GET /api/users/:username/artist-request</code> 🛡️</summary>

The artist request of the user with the given username.

#### Headers

- `Authorization: Bearer <token>`

#### Parameters

- `username` (path): the username of the user.

#### Example response

```json
{
	"artistRequest": {
		"artistRequestDate": "2026-10-30T08:00:00.000Z",
		"artistRequestStatus": true
	}
}
```

#### Response codes

- `200`: returns the date and the status of the artist request of the user.
- `401`: missing or invalid token.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.

</details>

<details>
<summary>Accept a request — <code>POST /api/users/:username/artist-request</code> 🛡️</summary>

Accepts the pending request of the user with the given username: clears it and creates an empty artist profile, which the user fills later.

#### Headers

- `Authorization: Bearer <token>`

#### Parameters

- `username` (path): the username of the user who asked.

#### Example response

```json
{
	"artist": {
		"username": "hugo",
		"biography": null,
		"genres": [],
		"city": null
	}
}
```

#### Response codes

- `201`: the request was accepted and the artist profile was created. Returns the new artist profile.
- `401`: missing or invalid token.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user has no pending request, or already is an artist.

</details>

<details>
<summary>Reject a request — <code>DELETE /api/users/:username/artist-request</code> 🛡️</summary>

Rejects the pending request of the user with the given username. Its date is kept, so the user knows the request exists but was rejected.

#### Headers

- `Authorization: Bearer <token>`

#### Parameters

- `username` (path): the username of the user who asked.

#### Response codes

- `204`: the request was rejected. Returns nothing.
- `401`: missing or invalid token.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user has no pending request.

</details>

## Errors

Every error is returned as `{ "error": "message" }` with its HTTP status code.

```json
{
	"error": "User not found"
}
```

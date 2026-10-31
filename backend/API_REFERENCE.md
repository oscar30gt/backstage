# API Reference

The _Backstage_ API is a JSON REST API served under `/api` (`http://localhost:3000/api` locally). Bodies are JSON, sent with `Content-Type: application/json`, and errors are answered as `{ "error": "message" }` (see [Errors](#errors)).

## Authentication

Users log in with Supabase in the frontend, which gets them a session token. Endpoints that need to know who is making the request read it from the `Authorization: Bearer <token>` header. The Headers of each endpoint say whether the token is required or optional; if they do not list it, the endpoint ignores it.

- 🔑 The endpoint requires a token. Without one, or with an invalid one, it answers `401`.
- 🛡️ The endpoint is for admins only. It answers `401` like when a token is missing or invalid, and `403` if the user is not an admin.
- Unmarked endpoints are public. Some of them show more to admins: those read the token if one is sent, and answer `401` if it is invalid.

Banned users act as if they were not logged in: endpoints that require authorization answer `403`. Public endpoints can still be used.

## Endpoints

- [Users](#users)
- [Moderation](#moderation)
- [Artist requests](#artist-requests)
- [Artists](#artists)
- [Follows](#follows)
- [Venues](#venues)
- [Posts](#posts)
- [Dates](#dates)

### Users

A user is identified by its `username`, chosen at sign up and never changed. Its public profile is its `username`, `name` and `avatar`.

<details>
<summary><h4>Sign up — <code>POST /api/users</code> 🔑</h4></summary>

Creates the profile of the user that owns the token, right after it signs up in Supabase Auth. Called once per user.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"username": "string",
	"name": "string",
	"avatar": "string | null"
}
```

- `username` (required): 3 to 30 lowercase letters, digits or underscores. It cannot be changed later.
- `name` (required): non-empty text, up to 50 characters.
- `avatar` (optional): URL of the profile picture, as non-empty text up to 2048 characters, or `null`. Default `null`.

##### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatar": null
	}
}
```

##### Response codes

- `201`: the profile was created. Returns the public profile of the new user.
- `400`: a field is missing or not valid.
- `401`: the token is missing or invalid.
- `409`: the username is taken, or the user that owns the token already signed up.

</details>

<details>
<summary><h4>Get a user — <code>GET /api/users/:username</code></h4></summary>

The public profile of a user. Admins also get its moderation flags (`isAdmin` and `banned`), and are the only ones that find banned users. The settings of the user are never returned.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin.

##### Parameters

- `username` (path): the username of the user.

##### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatar": "https://example.com/hugo.png"
	}
}
```

For admins, the user also has `"isAdmin"` and `"banned"`, both `true` or `false`.

##### Response codes

- `200`: the user was found. Returns its public profile, plus its moderation flags for admins.
- `401`: the token sent is invalid.
- `404`: there is no such user, or it is banned and the user making the request is not an admin.

</details>

<details>
<summary><h4>Get my profile — <code>GET /api/users/me</code> 🔑</h4></summary>

The account of the user that owns the token: its public profile, whether it is an admin, and its `settings`.

##### Headers

- `Authorization: Bearer <token>`

##### Example response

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

`settings` is a JSON object, `{}` by default and up to 4 KB, whose keys are chosen by the frontend.

##### Response codes

- `200`: returns the account of the user that owns the token.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Edit my profile — <code>PATCH /api/users/me</code> 🔑</h4></summary>

Changes the name, the avatar and/or the settings of the user that owns the token. Only the fields sent are changed.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"name": "string",
	"avatar": "string | null",
	"settings": {}
}
```

Send at least one of the fields.

- `name` (optional): non-empty text, up to 50 characters.
- `avatar` (optional): URL of the profile picture, as non-empty text up to 2048 characters, or `null` to remove it.
- `settings` (optional): an object with only the keys to change. Each first level key sent replaces the stored one as a whole (its value is not merged), and the keys not sent are kept: with `{ "theme": "dark", "lang": "es" }` stored, sending `{ "theme": "light" }` leaves `{ "theme": "light", "lang": "es" }`. The resulting settings must take up to 4 KB as JSON.

##### Example response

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

##### Response codes

- `200`: the profile was changed. Returns the updated account.
- `400`: no field is sent, or one is not valid (including settings that would take more than 4 KB).
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Delete my profile — <code>DELETE /api/users/me</code> 🔑</h4></summary>

Deletes the profile of the user that owns the token (settings included), everything that depends on it (artist profile, posts, comments, follows...), and its Supabase Auth account. If the Supabase Auth account cannot be deleted, nothing is deleted.

If the user has no profile yet, only the Supabase Auth account is deleted. The frontend uses this to discard the account Supabase creates when someone logs in with Google or Spotify without having signed up.

##### Headers

- `Authorization: Bearer <token>`

##### Response codes

- `204`: the profile and the Supabase Auth account were deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.

</details>

<details>
<summary><h4>List users — <code>GET /api/users</code></h4></summary>

Lists users sorted by username, one page at a time, optionally filtered. Banned users are only listed to admins, which also get the moderation flags (`isAdmin` and `banned`) of each user.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin.

##### Parameters

- `q` (query, optional): text that the username or the name must contain, ignoring case. Without it, every user is listed.
- `banned` (query, optional): `true` lists only banned users, and `false` only the rest. Non-admins never see banned users, so `true` lists nobody to them.
- `limit` (query, optional): users per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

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
	"total": 3,
	"nextCursor": "marco"
}
```

`total` is the number of users that match, counting every page. `nextCursor` is the username of the last user of the page, or `null` on the last page. For admins, each user also has `"isAdmin"` and `"banned"`.

##### Response codes

- `200`: returns one page of users, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `banned` is not `true` or `false`, or a parameter is sent more than once.
- `401`: the token sent is invalid.

</details>

<details>
<summary><h4>Check a username — <code>GET /api/users/:username/username-available</code></h4></summary>

Whether a username can be used to sign up, e.g. while it is being typed. The usernames of banned users are taken too, even though their profiles are hidden.

##### Parameters

- `username` (path): the username to check.

##### Example response

```json
{
	"available": true
}
```

`available` is `true` if nobody has the username.

##### Response codes

- `200`: returns whether the username is available.
- `400`: the username is not 3 to 30 lowercase letters, digits or underscores.

</details>

### Moderation

Admins ban users and give or remove the admin role. Banned users and their content are hidden from everyone but admins, and the API answers them as if they were not logged in.

<details>
<summary><h4>Ban a user — <code>POST /api/users/:username/ban</code> 🛡️</h4></summary>

Bans the user with the given username. From then on, it and its content (artist profile, posts...) are hidden from everyone but admins, and the API answers it as if it were not logged in.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user to ban.

##### Response codes

- `204`: the user was banned. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is already banned.

</details>

<details>
<summary><h4>Unban a user — <code>DELETE /api/users/:username/ban</code> 🛡️</h4></summary>

Removes the ban of the user with the given username. It and its content are visible again.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user to unban.

##### Response codes

- `204`: the ban was removed. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is not banned.

</details>

<details>
<summary><h4>Make a user admin — <code>POST /api/users/:username/admin</code> 🛡️</h4></summary>

Gives the admin role to the user with the given username.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user to make admin.

##### Response codes

- `204`: the user is now an admin. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is already an admin.

</details>

<details>
<summary><h4>Remove an admin — <code>DELETE /api/users/:username/admin</code> 🛡️</h4></summary>

Removes the admin role of the user with the given username. Admins can remove their own role.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the admin.

##### Response codes

- `204`: the user is no longer an admin. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user is not an admin.

</details>

### Artist requests

Users ask admins for an artist profile through a request, which is pending, rejected, or does not exist. When an admin accepts a request, the request is cleared and an empty artist profile is created.

<details>
<summary><h4>Get my request — <code>GET /api/users/me/artist-request</code> 🔑</h4></summary>

The artist request of the user that owns the token.

##### Headers

- `Authorization: Bearer <token>`

##### Example response

```json
{
	"artistRequest": {
		"artistRequestDate": "2026-10-30T08:00:00.000Z",
		"artistRequestStatus": true
	}
}
```

`artistRequestDate` is when the request was made, or `null` if there is none. `artistRequestStatus` is `true` while the request is pending, and `false` if it was rejected or there is none.

##### Response codes

- `200`: returns the date and the status of the request of the user that owns the token.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Ask to be an artist — <code>POST /api/users/me/artist-request</code> 🔑</h4></summary>

Makes a pending request, dated now, for the user that owns the token. A rejected request must be deleted before asking again.

##### Headers

- `Authorization: Bearer <token>`

##### Example response

```json
{
	"artistRequest": {
		"artistRequestDate": "2026-10-30T08:00:00.000Z",
		"artistRequestStatus": true
	}
}
```

`artistRequestDate` is when the request was made, and `artistRequestStatus` is `true`: the request is pending.

##### Response codes

- `201`: the request was made and is now pending. Returns its date and its status.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.
- `409`: the user is already an artist, or already has a request (pending or rejected).

</details>

<details>
<summary><h4>Delete my request — <code>DELETE /api/users/me/artist-request</code> 🔑</h4></summary>

Removes the request of the user that owns the token, pending or rejected. The user can then ask again.

##### Headers

- `Authorization: Bearer <token>`

##### Response codes

- `204`: the request was deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.
- `409`: the user has no request.

</details>

<details>
<summary><h4>Get a user's request — <code>GET /api/users/:username/artist-request</code> 🛡️</h4></summary>

The artist request of the user with the given username.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user.

##### Example response

```json
{
	"artistRequest": {
		"artistRequestDate": "2026-10-30T08:00:00.000Z",
		"artistRequestStatus": true
	}
}
```

`artistRequestDate` is when the request was made, or `null` if there is none. `artistRequestStatus` is `true` while the request is pending, and `false` if it was rejected or there is none.

##### Response codes

- `200`: returns the date and the status of the request of the user.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.

</details>

<details>
<summary><h4>Accept a request — <code>POST /api/users/:username/artist-request</code> 🛡️</h4></summary>

Accepts the pending request of the user with the given username: clears the request and creates an empty artist profile, which the user fills later.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user who asked.

##### Example response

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

##### Response codes

- `201`: the request was accepted and the artist profile was created. Returns the new, empty artist profile.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user has no pending request, or is already an artist.

</details>

<details>
<summary><h4>Reject a request — <code>DELETE /api/users/:username/artist-request</code> 🛡️</h4></summary>

Rejects the pending request of the user with the given username. Its date is kept, so the user knows the request exists but was rejected.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user who asked.

##### Response codes

- `204`: the request was rejected. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.
- `409`: the user has no pending request.

</details>

### Artists

An artist is a user with an artist profile, created when an admin accepts its artist request. Deleting the user deletes its artist profile too.

<details>
<summary><h4>Get an artist — <code>GET /api/artists/:username</code></h4></summary>

The artist profile of a user, the same for everyone. Banned artists are only found by admins.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin.

##### Parameters

- `username` (path): the username of the artist.

##### Example response

```json
{
	"artist": {
		"username": "hugo",
		"biography": "Indie rock from Zaragoza.",
		"genres": ["indie", "rock"],
		"city": "Zaragoza"
	}
}
```

`biography` and `city` are text, or `null` if not set. `genres` is a list of lowercase tags, empty if there are none.

##### Response codes

- `200`: the artist was found. Returns its artist profile.
- `401`: the token sent is invalid.
- `404`: there is no such user, it is not an artist, or it is banned and the user making the request is not an admin.

</details>

<details>
<summary><h4>Get my artist profile — <code>GET /api/artists/me</code> 🔑</h4></summary>

The artist profile of the user that owns the token.

##### Headers

- `Authorization: Bearer <token>`

##### Example response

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

`biography` and `city` are text, or `null` if not set. `genres` is a list of lowercase tags, empty if there are none.

##### Response codes

- `200`: returns the artist profile of the user that owns the token.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or is not an artist.

</details>

<details>
<summary><h4>Edit my artist profile — <code>PATCH /api/artists/me</code> 🔑</h4></summary>

Changes the biography, the genres and/or the city of the artist profile of the user that owns the token. Only the fields sent are changed.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"biography": "string | null",
	"genres": ["string"],
	"city": "string | null"
}
```

Send at least one of the fields.

- `biography` (optional): non-empty text, or `null` to remove it.
- `genres` (optional): a list of non-empty text that replaces the stored one (`[]` removes every genre). Genres are saved trimmed and in lowercase, without repeats: `[" Rock", "rock", "Indie"]` is saved as `["rock", "indie"]`.
- `city` (optional): non-empty text, or `null` to remove it.

##### Example response

```json
{
	"artist": {
		"username": "hugo",
		"biography": "Indie rock from Zaragoza.",
		"genres": ["rock", "indie"],
		"city": "Zaragoza"
	}
}
```

##### Response codes

- `200`: the artist profile was changed. Returns the updated artist profile.
- `400`: no field is sent, or one is not valid.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or is not an artist.

</details>

<details>
<summary><h4>List artists — <code>GET /api/artists</code></h4></summary>

Lists artist profiles sorted by username, one page at a time, optionally filtered. Banned artists are only listed to admins, which get the same profiles as anyone.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin.

##### Parameters

- `q` (query, optional): text that the username or the name of the artist must contain, ignoring case. Without it, every artist is listed.
- `genres` (query, optional): comma separated genres (e.g. `rock,indie`), ignoring case. Only the artists with at least one of them are listed. Without it, every genre is listed.
- `banned` (query, optional): `true` lists only banned artists, and `false` only the rest. Non-admins never see banned artists, so `true` lists nobody to them.
- `limit` (query, optional): artists per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"artists": [
		{
			"username": "hugo",
			"biography": "Indie rock from Zaragoza.",
			"genres": ["indie", "rock"],
			"city": "Zaragoza"
		}
	],
	"total": 2,
	"nextCursor": "hugo"
}
```

`total` is the number of artists that match, counting every page. `nextCursor` is the username of the last artist of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of artists, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `banned` is not `true` or `false`, or a parameter is sent more than once.
- `401`: the token sent is invalid.

</details>

### Follows

Users follow artists. Each user sees the artists it follows, and each artist sees who follows it; everyone else, admins included, only sees how many followers an artist has.

<details>
<summary><h4>List who I follow — <code>GET /api/users/me/following</code> 🔑</h4></summary>

Lists the artists followed by the user that owns the token, sorted by username, one page at a time. Banned artists are left out, and not counted.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): artists per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"following": [
		{
			"username": "hugo",
			"biography": "Indie rock from Zaragoza.",
			"genres": ["indie", "rock"],
			"city": "Zaragoza"
		}
	],
	"total": 42,
	"nextCursor": "hugo"
}
```

`total` is the number of artists the user follows, counting every page. `nextCursor` is the username of the last artist of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of the artists the user follows, how many it follows in total, and the cursor of the next page.
- `400`: `limit` is not an integer, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Follow an artist — <code>POST /api/users/me/following</code> 🔑</h4></summary>

Makes the user that owns the token follow an artist.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"username": "string"
}
```

- `username` (required): the username of the artist to follow. It cannot be the user making the request.

##### Example response

```json
{
	"artist": {
		"username": "hugo",
		"biography": "Indie rock from Zaragoza.",
		"genres": ["indie", "rock"],
		"city": "Zaragoza"
	}
}
```

##### Response codes

- `201`: the user now follows the artist. Returns the artist profile of the followed artist.
- `400`: `username` is missing, or is the username of the user making the request.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no such artist (the user does not exist, is not an artist, or is banned).
- `409`: the user already follows the artist.

</details>

<details>
<summary><h4>Unfollow an artist — <code>DELETE /api/users/me/following</code> 🔑</h4></summary>

Makes the user that owns the token stop following an artist.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"username": "string"
}
```

- `username` (required): the username of the artist to unfollow.

##### Response codes

- `204`: the user no longer follows the artist. Returns nothing.
- `400`: `username` is missing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or does not follow the artist.

</details>

<details>
<summary><h4>Get an artist's followers — <code>GET /api/artists/:username/followers</code></h4></summary>

How many users follow an artist. The artist itself also gets who they are: their public profiles, sorted by username, one page at a time. Banned followers are left out, and not counted, even for admins. Banned artists are only found by admins.

##### Headers

- `Authorization: Bearer <token>` (optional): needed by the artist to get the list of followers, and by admins to find banned artists.

##### Parameters

- `username` (path): the username of the artist.
- `limit` (query, optional): followers per page, from 1 to 100 (out of range values are clamped). Default `20`. Only used for the artist.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned. Only used for the artist.

##### Example response

For the artist:

```json
{
	"followers": [
		{
			"username": "marco",
			"name": "Marco Benavides Rubia",
			"avatar": null
		}
	],
	"total": 42,
	"nextCursor": "marco"
}
```

For anyone else, admins included:

```json
{
	"total": 42
}
```

`total` is the number of followers of the artist, counting every page. `nextCursor` is the username of the last follower of the page, or `null` on the last page.

##### Response codes

- `200`: the artist was found. Returns how many followers it has, plus one page of them and the cursor of the next page if the user making the request is the artist.
- `400`: `limit` is not an integer, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `404`: there is no such user, it is not an artist, or it is banned and the user making the request is not an admin.

</details>

### Venues

Venues are the places where concerts take place. Their ids are not generated by the API: they are the ids of the external API each venue is taken from. Any user can create a venue and nobody owns it; only admins delete them.

<details>
<summary><h4>List venues — <code>GET /api/venues</code></h4></summary>

Lists venues sorted by name, one page at a time, optionally only those near a point. Everyone gets the same list.

##### Parameters

- `location` (query, optional): the point to search around, as `lat,lng` in degrees (e.g. `41.6488,-0.8891`). Must be sent together with `max_distance`.
- `max_distance` (query, optional): how far from `location` a venue can be, in meters. Must be sent together with `location`. Without both, every venue is listed.
- `limit` (query, optional): venues per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"venues": [
		{
			"id": 2,
			"name": "Auditorio Alto",
			"location": { "lat": 42.1401, "lng": -0.4089 }
		},
		{
			"id": 1,
			"name": "Sala del Ebro",
			"location": { "lat": 41.6488, "lng": -0.8891 }
		}
	],
	"total": 5,
	"nextCursor": 1
}
```

`location` is in degrees. `total` is the number of venues that match, counting every page. `nextCursor` is the id of the last venue of the page, or `null` on the last page. If that venue is deleted before the next page is asked for, the next page comes back empty.

##### Response codes

- `200`: returns one page of venues, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, `location` or `max_distance` is not valid, only one of them is sent, or a parameter is sent more than once.

</details>

<details>
<summary><h4>Create a venue — <code>POST /api/venues</code> 🔑</h4></summary>

Creates a venue, with the id it has in the external API it is taken from. Any signed up user can create one, and nobody owns it.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"id": "number",
	"name": "string",
	"location": { "lat": "number", "lng": "number" }
}
```

- `id` (required): a positive integer, the id of the venue in the external API it is taken from.
- `name` (required): non-empty text.
- `location` (required): where the venue is, in degrees: `lat` from -90 to 90 and `lng` from -180 to 180.

##### Example response

```json
{
	"venue": {
		"id": 1,
		"name": "Sala del Ebro",
		"location": { "lat": 41.6488, "lng": -0.8891 }
	}
}
```

##### Response codes

- `201`: the venue was created. Returns the new venue.
- `400`: a field is missing or not valid.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.
- `409`: there is already a venue with that id.

</details>

<details>
<summary><h4>Get a venue — <code>GET /api/venues/:id</code></h4></summary>

The venue with the given id, the same for everyone.

##### Parameters

- `id` (path): the id of the venue.

##### Example response

```json
{
	"venue": {
		"id": 1,
		"name": "Sala del Ebro",
		"location": { "lat": 41.6488, "lng": -0.8891 }
	}
}
```

`location` is in degrees.

##### Response codes

- `200`: the venue was found. Returns it.
- `404`: there is no venue with that id.

</details>

<details>
<summary><h4>Delete a venue — <code>DELETE /api/venues/:id</code> 🛡️</h4></summary>

Deletes the venue with the given id. Its dates (concerts) are kept, without venue.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the venue.

##### Response codes

- `204`: the venue was deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no venue with that id.

</details>

### Posts

Artists announce concerts in posts. A post has one date (a single) or several (a tour), and each date is a concert at a venue, read with the [Dates](#dates) endpoints. Everyone sees the same posts, admins included, and the posts of banned artists are hidden from everyone.

<details>
<summary><h4>List posts — <code>GET /api/posts</code></h4></summary>

Lists posts, newest first, one page at a time, optionally filtered. Everyone gets the same list: the posts of banned artists are left out, even for admins.

##### Parameters

- `artists` (query, optional): comma separated usernames (e.g. `hugo,marco`). Only the posts created by, or mentioning, at least one of these artists are listed.
- `genres` (query, optional): comma separated genres (e.g. `rock,indie`), ignoring case. Only the posts with one of these genres are listed.
- `type` (query, optional): `tour` lists only the posts with several dates, and `single` only those with one.
- `max_age_rating` (query, optional): an integer. Only the posts without age rating, or with one up to this age, are listed.
- `published_after` (query, optional): a date, `YYYY-MM-DD`. Only the posts created on this day (UTC) or later are listed.
- `published_before` (query, optional): a date, `YYYY-MM-DD`. Only the posts created on this day (UTC) or earlier are listed. If it is before `published_after`, no post is listed.
- `limit` (query, optional): posts per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"posts": [
		{
			"id": 7,
			"title": "Gira de otoño",
			"description": "Two dates across Aragón.",
			"banner": "https://example.com/gira.png",
			"theme": "#1a2b3c",
			"genre": "indie",
			"ageRating": 16,
			"commentsEnabled": true,
			"owner": "hugo",
			"creationDate": "2026-10-30T08:00:00.000Z",
			"mentions": ["marco"],
			"dates": 2
		}
	],
	"total": 9,
	"nextCursor": 7
}
```

`banner` is the URL of the banner picture and `theme` the color of the post. `ageRating` is the minimum recommended age, or `null`. `owner` is the username of the artist that created the post, and `creationDate` when it was created. `mentions` are the usernames of the artists mentioned in the post, sorted (banned ones are left out). `dates` is the number of dates (concerts) of the post; they are listed by `GET /api/posts/:id/dates`.

`total` is the number of posts that match, counting every page. `nextCursor` is the id of the last post of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of posts, how many match in total, and the cursor of the next page.
- `400`: `limit` or `max_age_rating` is not an integer, `after` is not a positive integer, a date is not valid, `type` is not `tour` or `single`, or a parameter is sent more than once.

</details>

<details>
<summary><h4>Create a post — <code>POST /api/posts</code> 🔑</h4></summary>

Creates a post owned by the artist that owns the token, with its dates (concerts) and the artists it mentions. Only artists can create posts. The dates cannot be added, changed or deleted later: they are deleted with the post.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"title": "string",
	"description": "string | null",
	"banner": "string | null",
	"theme": "string",
	"genre": "string | null",
	"ageRating": "number | null",
	"commentsEnabled": "boolean",
	"mentions": ["string"],
	"dates": [
		{
			"venue": "number",
			"startTime": "string",
			"endTime": "string | null",
			"minPrice": "number | null",
			"maxPrice": "number | null",
			"ticketsUrl": "string | null"
		}
	]
}
```

- `title` (required): non-empty text.
- `theme` (required): the color of the post, as a hex color (e.g. `#1a2b3c`).
- `dates` (required): the concerts of the post, from 1 to 100. Each one has:
  - `venue` (required): the id of an existing venue.
  - `startTime` (required): when the concert starts, in the local time of the venue, as `YYYY-MM-DDTHH:MM` or `YYYY-MM-DDTHH:MM:SS` (e.g. `2027-03-01T20:00`). A time zone (`Z`, `+01:00`) is accepted but ignored, so everyone sees the time at the venue.
  - `endTime` (optional): when the concert ends, in the same format, not before `startTime`. Default `null`.
  - `minPrice` and `maxPrice` (optional): the cheapest and the most expensive ticket, as integers from 0 to 32767, with `minPrice` not above `maxPrice`. Default `null`.
  - `ticketsUrl` (optional): where to buy tickets, as non-empty text up to 2048 characters. Default `null`.
- `description` (optional): non-empty text, or `null`. Default `null`.
- `banner` (optional): URL of the banner picture, as non-empty text up to 2048 characters, or `null`. Default `null`.
- `genre` (optional): non-empty text, saved trimmed and in lowercase, or `null`. Default `null`.
- `ageRating` (optional): the minimum recommended age, as an integer from 0 to 99, or `null`. Default `null`.
- `commentsEnabled` (optional): whether users can comment on the post. Default `true`.
- `mentions` (optional): the usernames of up to 20 artists mentioned in the post, not including the user making the request. Repeated usernames are saved once. Default `[]`.

##### Example response

```json
{
	"post": {
		"id": 7,
		"title": "Gira de otoño",
		"description": "Two dates across Aragón.",
		"banner": "https://example.com/gira.png",
		"theme": "#1a2b3c",
		"genre": "indie",
		"ageRating": 16,
		"commentsEnabled": true,
		"owner": "hugo",
		"creationDate": "2026-10-30T08:00:00.000Z",
		"mentions": ["marco"],
		"dates": 2
	}
}
```

`owner` is the user making the request, and `creationDate` is now. `mentions` are the usernames of the mentioned artists, sorted. `dates` is the number of dates created.

##### Response codes

- `201`: the post was created with its dates and mentions. Returns the new post.
- `400`: a field is missing or not valid, or `mentions` includes the user making the request.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an artist, or is banned.
- `404`: the user making the request has not signed up yet, a venue does not exist, or a mentioned artist does not exist (or is banned). Nothing is created.

</details>

<details>
<summary><h4>Get a post — <code>GET /api/posts/:id</code></h4></summary>

The post with the given id, the same for everyone. The posts of banned artists are not found, even by admins.

##### Parameters

- `id` (path): the id of the post.

##### Example response

```json
{
	"post": {
		"id": 7,
		"title": "Gira de otoño",
		"description": "Two dates across Aragón.",
		"banner": "https://example.com/gira.png",
		"theme": "#1a2b3c",
		"genre": "indie",
		"ageRating": 16,
		"commentsEnabled": true,
		"owner": "hugo",
		"creationDate": "2026-10-30T08:00:00.000Z",
		"mentions": ["marco"],
		"dates": 2
	}
}
```

`banner` is the URL of the banner picture and `theme` the color of the post. `ageRating` is the minimum recommended age, or `null`. `owner` is the username of the artist that created the post, and `creationDate` when it was created. `mentions` are the usernames of the artists mentioned in the post, sorted (banned ones are left out). `dates` is the number of dates (concerts) of the post; they are listed by `GET /api/posts/:id/dates`.

##### Response codes

- `200`: the post was found. Returns it.
- `404`: there is no post with that id, or its artist is banned.

</details>

<details>
<summary><h4>Delete a post — <code>DELETE /api/posts/:id</code> 🔑</h4></summary>

Deletes the post with the given id, along with its dates (concerts), mentions, comments and likes. Only the artist that created it and admins can delete it: to anyone else, it does not exist. Admins can also delete the posts of banned artists.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the post.

##### Response codes

- `204`: the post was deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no post with that id, or the user is neither its artist nor an admin.

</details>

### Dates

The dates of a post are its concerts, each at a venue. They are created with their post and deleted with it: they cannot be created, changed or deleted on their own. Everyone sees the same dates, admins included, and the dates of the posts of banned artists are hidden from everyone.

<details>
<summary><h4>List dates — <code>GET /api/dates</code></h4></summary>

Lists the dates of every post by start time, one page at a time, optionally filtered. Everyone gets the same list: the dates of the posts of banned artists are left out, even for admins.

##### Parameters

- `venue` (query, optional): the id of a venue. Only the dates at this venue are listed.
- `location` (query, optional): the point to search around, as `lat,lng` in degrees (e.g. `41.6488,-0.8891`). Must be sent together with `max_distance`.
- `max_distance` (query, optional): how far from `location` the venue of a date can be, in meters. Must be sent together with `location`. Dates without venue are left out.
- `starts_after` (query, optional): a date, `YYYY-MM-DD`. Only the dates starting on this day or later, in the local time of their venue, are listed.
- `starts_before` (query, optional): a date, `YYYY-MM-DD`. Only the dates starting on this day or earlier, in the local time of their venue, are listed. If it is before `starts_after`, no date is listed.
- `limit` (query, optional): dates per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"dates": [
		{
			"id": 12,
			"post": 7,
			"venue": 1,
			"startTime": "2027-03-01T20:00:00",
			"endTime": "2027-03-01T23:30:00",
			"minPrice": 15,
			"maxPrice": 30,
			"ticketsUrl": "https://example.com/tickets"
		}
	],
	"total": 9,
	"nextCursor": 12
}
```

`post` is the id of the post that announces the date. `venue` is the id of the venue where the date takes place (read it with `GET /api/venues/:id`), or `null` if the venue was deleted. `startTime` and `endTime` are in the local time of the venue, without time zone, and `endTime` is `null` if not set. `minPrice` and `maxPrice` are the cheapest and the most expensive ticket, and `ticketsUrl` is where to buy them; each one is `null` if not set.

`total` is the number of dates that match, counting every page. `nextCursor` is the id of the last date of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of dates, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` or `venue` is not a positive integer, `location`, `max_distance` or a date is not valid, only one of `location` and `max_distance` is sent, or a parameter is sent more than once.

</details>

<details>
<summary><h4>Get a date — <code>GET /api/dates/:id</code></h4></summary>

The date with the given id, the same for everyone. The dates of the posts of banned artists are not found, even by admins.

##### Parameters

- `id` (path): the id of the date.

##### Example response

```json
{
	"date": {
		"id": 12,
		"post": 7,
		"venue": 1,
		"startTime": "2027-03-01T20:00:00",
		"endTime": "2027-03-01T23:30:00",
		"minPrice": 15,
		"maxPrice": 30,
		"ticketsUrl": "https://example.com/tickets"
	}
}
```

`post` is the id of the post that announces the date. `venue` is the id of the venue where the date takes place (read it with `GET /api/venues/:id`), or `null` if the venue was deleted. `startTime` and `endTime` are in the local time of the venue, without time zone, and `endTime` is `null` if not set. `minPrice` and `maxPrice` are the cheapest and the most expensive ticket, and `ticketsUrl` is where to buy them; each one is `null` if not set.

##### Response codes

- `200`: the date was found. Returns it.
- `404`: there is no date with that id, or the artist of its post is banned.

</details>

<details>
<summary><h4>List a post's dates — <code>GET /api/posts/:id/dates</code></h4></summary>

Lists the dates of a post by start time, one page at a time. The same for everyone: the posts of banned artists are not found, even by admins.

##### Parameters

- `id` (path): the id of the post.
- `limit` (query, optional): dates per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"dates": [
		{
			"id": 12,
			"post": 7,
			"venue": 1,
			"startTime": "2027-03-01T20:00:00",
			"endTime": "2027-03-01T23:30:00",
			"minPrice": 15,
			"maxPrice": 30,
			"ticketsUrl": "https://example.com/tickets"
		}
	],
	"total": 2,
	"nextCursor": 12
}
```

`post` is the id of the post that announces the date. `venue` is the id of the venue where the date takes place (read it with `GET /api/venues/:id`), or `null` if the venue was deleted. `startTime` and `endTime` are in the local time of the venue, without time zone, and `endTime` is `null` if not set. `minPrice` and `maxPrice` are the cheapest and the most expensive ticket, and `ticketsUrl` is where to buy them; each one is `null` if not set.

`total` is the number of dates of the post, counting every page. `nextCursor` is the id of the last date of the page, or `null` on the last page.

##### Response codes

- `200`: the post was found. Returns one page of its dates, how many it has in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, or a parameter is sent more than once.
- `404`: there is no post with that id, or its artist is banned.

</details>

## Errors

Every error is returned as `{ "error": "message" }`, with its HTTP status code. The message says what went wrong, for developers; it is not meant to be shown to users.

```json
{
	"error": "User not found"
}
```

An unexpected error is answered with `500` and `{ "error": "Internal error" }`.

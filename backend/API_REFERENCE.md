# API Reference

The _Backstage_ API is a JSON REST API served under `/api` (`http://localhost:3000/api` locally). Bodies are JSON, sent with `Content-Type: application/json`, and errors are answered as `{ "error": "message" }` (see [Errors](#errors)).

## Authentication

Users log in with Supabase in the frontend, which gets them a session token. Endpoints that need to know who is making the request read it from the `Authorization: Bearer <token>` header. The Headers of each endpoint say whether the token is required or optional; if they do not list it, the endpoint ignores it.

- 🔑 The endpoint requires a token. Without one, or with an invalid one, it answers `401`.
- 🛡️ The endpoint is for admins only. It answers `401` like when a token is missing or invalid, and `403` if the user is not an admin.
- Unmarked endpoints are public. Some of them show more to admins, or tell whether the user making the request likes each post: those read the token if one is sent, and answer `401` if it is invalid, and `403` if its user is banned.

Banned users cannot use the API logged in: every endpoint that reads the token answers them `403`. Without a token, the public endpoints can still be used.

Public endpoints also read the token to hide what the users that block the user making the request have (see [Blocks](#blocks)).

## Genres

Genres are a fixed list of 22, the same for posts and the favorites of each user:

`Pop`, `Rock`, `Indie`, `Hip-Hop`, `Rap`, `R&B`, `Reggaeton`, `Latin`, `Electronic`, `Techno`, `House`, `Jazz`, `Blues`, `Soul`, `Funk`, `Metal`, `Punk`, `Folk`, `Country`, `Classical`, `Flamenco`, `K-Pop`

Every field and parameter with genres accepts only these, written exactly as above: they are saved and returned as sent, so `hip-hop` or `" Hip-Hop"` are not genres and answer `400`. In query parameters, encode the `&` of `R&B` (`R%26B`).

## Endpoints

- [Users](#users)
- [Moderation](#moderation)
- [Artist requests](#artist-requests)
- [Artists](#artists)
- [Follows](#follows)
- [Blocks](#blocks)
- [Posts](#posts)
- [Concerts](#concerts)
- [Likes](#likes)
- [Comments](#comments)
- [Been and wanna go](#been-and-wanna-go)
- [Reports](#reports)
- [Search and Feed](#search-and-feed)

### Users

A user is identified by its `username`, chosen at sign up and never changed. Its public profile is its `username`, `name` and `avatarUrl`.

<details>
<summary><h4>Sign up — <code>POST /api/users</code> 🔑</h4></summary>

Creates the profile of the user that owns the token, right after it signs up in Supabase Auth. Called once per user.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"username": "hugo", // 3 to 30 lowercase letters, digits or underscores
	"name": "Hugo García Sánchez", // up to 60 characters
	"avatarUrl": "https://images.example.com/avatars/hugo.jpg", // optional, up to 512 characters, or null
	"genres": ["Indie", "Rock", "Folk"] // exactly 3 different genres
}
```

- `username` (required): 3 to 30 lowercase letters, digits or underscores. It cannot be changed later.
- `name` (required): non-empty text, up to 60 characters.
- `avatarUrl` (optional): URL of the profile picture, as non-empty text up to 512 characters, or `null`. Default `null`.
- `genres` (required): exactly 3 different [genres](#genres), the user's favorites: they start its recommendations, see the [feed](#search-and-feed). Repeats count once, so `["Rock", "Rock", "Pop"]` are only 2.

##### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatarUrl": "https://images.example.com/avatars/hugo.jpg" // or null
	}
}
```

##### Response codes

- `201`: the profile was created. Returns the public profile of the new user.
- `400`: a field is missing or not valid: `genres` is not a list of 3 different genres (`"genres must be a list of 3 genres"`), or one of them is not a genre of the app (`"Unknown genre: Trap (in genres)"`).
- `401`: the token is missing or invalid.
- `409`: the username is taken, or the user that owns the token already signed up.

</details>

<details>
<summary><h4>Get a user — <code>GET /api/users/:username</code></h4></summary>

The public profile of a user, with its public settings. Admins also get its moderation flags (`isAdmin` and `isBanned`), and are the only ones that find banned users. A user that blocks the user making the request is shown as not found (see [Blocks](#blocks)), except to admins. Its public settings are then all `false`.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, and whether the user blocks it.

##### Parameters

- `username` (path): the username of the user.

##### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatarUrl": "https://images.example.com/avatars/hugo.jpg", // or null
		"settings": { "showFollowing": false } // only the public ones saved
	}
}
```

`settings` has only the public settings the user has saved, out of `showFollowing` and `showLikedPosts`: they say what its profile shows. It is `{}` if it saved none. The rest are only returned to the user itself (see [`GET /api/users/me/settings`](#get-my-settings)), so admins also get only the public ones.

For admins, the user also has `"isAdmin"` and `"isBanned"`, both `true` or `false`.

##### Response codes

- `200`: the user was found. Returns its public profile and public settings, plus its moderation flags for admins.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no such user, or it is banned and the user making the request is not an admin.

</details>

<details>
<summary><h4>Get my profile — <code>GET /api/users/me</code> 🔑</h4></summary>

The account of the user that owns the token: its public profile, whether it is an admin or an artist, and its `settings`.

##### Headers

- `Authorization: Bearer <token>`

##### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García Sánchez",
		"avatarUrl": "https://images.example.com/avatars/hugo.jpg", // or null,
		"isAdmin": false,
		"isArtist": false, // true once it has an artist profile
		"settings": { "theme": "dark", "lang": "es" } // keys chosen by the frontend
	}
}
```

`settings` is a JSON object, `{}` by default and up to 4 KB, whose keys are chosen by the frontend. It is changed with [`PATCH /api/users/me/settings`](#edit-my-settings).

##### Response codes

- `200`: returns the account of the user that owns the token.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Edit my profile — <code>PATCH /api/users/me</code> 🔑</h4></summary>

Changes the name and/or the avatar of the user that owns the token. Only the fields sent are changed. The settings are changed with [`PATCH /api/users/me/settings`](#edit-my-settings), and are kept even if sent here.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"name": "Hugo García", // optional, up to 60 characters
	"avatarUrl": null // optional, up to 512 characters, or null to remove it
}
```

Send at least one of the fields.

- `name` (optional): non-empty text, up to 60 characters.
- `avatarUrl` (optional): URL of the profile picture, as non-empty text up to 512 characters, or `null` to remove it.

##### Example response

```json
{
	"user": {
		"username": "hugo",
		"name": "Hugo García",
		"avatarUrl": null, // or the URL of the profile picture,
		"isAdmin": false,
		"isArtist": false, // true once it has an artist profile
		"settings": { "theme": "dark", "lang": "es" } // keys chosen by the frontend
	}
}
```

##### Response codes

- `200`: the profile was changed. Returns the updated account.
- `400`: neither `name` nor `avatarUrl` is sent, or one is not valid.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4 id="get-my-settings">Get my settings — <code>GET /api/users/me/settings</code> 🔑</h4></summary>

All the settings of the user that owns the token: a JSON object, `{}` by default and up to 4 KB, whose keys are chosen by the frontend.

##### Headers

- `Authorization: Bearer <token>`

##### Example response

```json
{
	"settings": { "theme": "dark", "lang": "es" } // keys chosen by the frontend
}
```

##### Response codes

- `200`: returns the settings of the user that owns the token.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4 id="edit-my-settings">Edit my settings — <code>PATCH /api/users/me/settings</code> 🔑</h4></summary>

Changes only the settings sent of the user that owns the token. Each first level key sent replaces the stored one as a whole, or is added if there is none, and the keys not sent are kept: with `{ "theme": "dark", "lang": "es" }` stored, sending `{ "theme": "light" }` leaves `{ "theme": "light", "lang": "es" }`.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"theme": "light", // any keys chosen by the frontend
	"privacy": { "showFollowing": false } // replaced as a whole: its own keys are not merged
}
```

An object with at least one key. Its values can be any JSON. The resulting settings must take up to 4 KB as JSON.

##### Example response

```json
{
	"settings": { "theme": "light", "lang": "es", "privacy": { "showFollowing": false } } // all of them, as saved
}
```

##### Response codes

- `200`: the settings were changed. Returns all of them, as saved.
- `400`: the body is not an object, it has no keys, or the resulting settings would take more than 4 KB.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Delete my profile — <code>DELETE /api/users/me</code> 🔑</h4></summary>

Deletes the profile of the user that owns the token (settings included) and everything that depends on it (artist profile, posts, comments, follows, blocks...).

Its pictures (its folder in the `images` bucket) and its Supabase Auth account are deleted too, so it can no longer log in.

##### Headers

- `Authorization: Bearer <token>`

##### Response codes

- `204`: the profile, the pictures and the account were deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.
- `500`: Supabase could not delete the pictures or the account. The profile is kept.

</details>

<details>
<summary><h4>List users — <code>GET /api/users</code></h4></summary>

Lists users sorted by username, one page at a time, optionally filtered. Banned users are only listed to admins, which also get the moderation flags (`isAdmin` and `isBanned`) of each user. A user that blocks the user making the request is shown as not found (see [Blocks](#blocks)), except to admins.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, and which users block it.

##### Parameters

- `q` (query, optional): text that the username or the name must contain, ignoring case. Without it, every user is listed.
- `banned` (query, optional): `true` lists only banned users, and `false` only the rest. Non-admins never see banned users, so `true` lists nobody to them.
- `pending_request` (query, optional, admins only): `true` lists only the users with a pending [artist request](#artist-requests), and `false` only the rest. Non-admins that send it get a `403`.
- `limit` (query, optional): users per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"users": [
		{
			"username": "hugo",
			"name": "Hugo García Sánchez",
			"avatarUrl": "https://images.example.com/avatars/hugo.jpg" // or null
		},
		{
			"username": "marco",
			"name": "Marco Benavides Rubia",
			"avatarUrl": null // or the URL of the profile picture
		}
	],
	"total": 4,
	"nextCursor": "marco" // null on the last page
}
```

`total` is the number of users that match, counting every page. `nextCursor` is the username of the last user of the page, or `null` on the last page. For admins, each user also has `"isAdmin"` and `"isBanned"`. With `pending_request=true`, each one also has `"requestedAt"`, when it made its request (e.g. `"2026-10-30T08:00:00.000Z"`).

##### Response codes

- `200`: returns one page of users, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `banned` or `pending_request` is not `true` or `false`, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned, or `pending_request` is sent and it is not an admin.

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

Admins ban users and give or remove the admin role. Banned users and their content are hidden from everyone but admins, and the API answers `403` to their requests that send a token.

<details>
<summary><h4>Check a ban — <code>GET /api/users/:username/ban</code> 🛡️</h4></summary>

Whether the user with the given username is banned.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user.

##### Example response

```json
{
	"isBanned": true
}
```

`isBanned` is `true` if the user is banned.

##### Response codes

- `200`: returns whether the user is banned.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.

</details>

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
<summary><h4>Check the admin role — <code>GET /api/users/:username/admin</code> 🛡️</h4></summary>

Whether the user with the given username is an admin.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user.

##### Example response

```json
{
	"isAdmin": false
}
```

`isAdmin` is `true` if the user is an admin.

##### Response codes

- `200`: returns whether the user is an admin.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.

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

Users ask admins for an artist profile through a request, which is pending, rejected, or does not exist. When an admin accepts a request, the request is cleared and an empty artist profile is created; from then on the request shows as accepted.

<details>
<summary><h4>Get my request — <code>GET /api/users/me/artist-request</code> 🔑</h4></summary>

The artist request of the user that owns the token.

##### Headers

- `Authorization: Bearer <token>`

##### Example response

```json
{
	"artistRequest": {
		"creationDate": "2024-05-02T09:30:00.000Z", // or null if there is no request
		"status": "pending" // "pending", "rejected", "accepted", or null if there is no request
	}
}
```

`status` is `"pending"` while the request waits for an admin, `"rejected"` if an admin rejected it, `"accepted"` if the user is already an artist, or `null` if there is no request. `creationDate` is when the request was made, or `null` if there is none (also when accepted).

##### Response codes

- `200`: returns the status and the creation date of the request of the user that owns the token.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Ask to be an artist — <code>POST /api/users/me/artist-request</code> 🔑</h4></summary>

Makes a pending request, dated now, for the user that owns the token. A rejected request must be deleted before asking again.

##### Headers

- `Authorization: Bearer <token>`

##### Response codes

- `204`: the request was made and is now pending. Returns nothing.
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
		"creationDate": "2024-05-02T09:30:00.000Z", // or null if there is no request
		"status": "pending" // "pending", "rejected", "accepted", or null if there is no request
	}
}
```

`status` is `"pending"` while the request waits for an admin, `"rejected"` if an admin rejected it, `"accepted"` if the user is already an artist, or `null` if there is no request. `creationDate` is when the request was made, or `null` if there is none (also when accepted).

##### Response codes

- `200`: returns the status and the creation date of the request of the user.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no such user.

</details>

<details>
<summary><h4>Accept a request — <code>POST /api/users/:username/artist-request/accept</code> 🛡️</h4></summary>

Accepts the pending request of the user with the given username: clears the request and creates an empty artist profile, which the user fills later.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user who asked.

##### Example response

```json
{
	"artist": {
		"username": "travisscott",
		"biography": null,
		"city": null,
		"followers": 0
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
<summary><h4>Reject a request — <code>POST /api/users/:username/artist-request/reject</code> 🛡️</h4></summary>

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

The artist profile of a user. Banned artists are only found by admins. The artists that block the user making the request are not found by it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, and whether the artist blocks it.

##### Parameters

- `username` (path): the username of the artist.

##### Example response

```json
{
	"artist": {
		"username": "travisscott",
		"biography": "Rapper and producer from Houston. Founder of Cactus Jack Records.", // or null
		"city": "Houston", // or null
		"followers": 1284 // banned followers are not counted
	}
}
```

`biography` and `city` are text, or `null` if not set. `followers` is the number of users that follow the artist (banned ones are not counted); only the artist lists them, with `GET /api/artists/me/followers`.

##### Response codes

- `200`: the artist was found. Returns its artist profile.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no such user, it is not an artist, or it is banned and the user making the request is not an admin, or it blocks the user making the request.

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
		"username": "travisscott",
		"biography": "Rapper and producer from Houston. Founder of Cactus Jack Records.", // or null
		"city": "Houston", // or null
		"followers": 1284 // banned followers are not counted
	}
}
```

`biography` and `city` are text, or `null` if not set. `followers` is the number of users that follow the artist (banned ones are not counted); only the artist lists them, with `GET /api/artists/me/followers`.

##### Response codes

- `200`: returns the artist profile of the user that owns the token.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or is not an artist.

</details>

<details>
<summary><h4>Edit my artist profile — <code>PATCH /api/artists/me</code> 🔑</h4></summary>

Changes the biography and/or the city of the artist profile of the user that owns the token. Only the fields sent are changed.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"biography": "Rapper and producer from Houston. Founder of Cactus Jack Records.", // optional, or null to remove it
	"city": "Houston" // optional, or null to remove it
}
```

Send at least one of the fields.

- `biography` (optional): non-empty text, or `null` to remove it.
- `city` (optional): non-empty text, or `null` to remove it.

##### Example response

```json
{
	"artist": {
		"username": "travisscott",
		"biography": "Rapper and producer from Houston. Founder of Cactus Jack Records.", // or null
		"city": "Houston", // or null
		"followers": 1284 // banned followers are not counted
	}
}
```

##### Response codes

- `200`: the artist profile was changed. Returns the updated artist profile.
- `400`: no field is sent, or one is not valid (e.g. an empty `biography`).
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or is not an artist.

</details>

<details>
<summary><h4>List artists — <code>GET /api/artists</code></h4></summary>

Lists artist profiles sorted by username, one page at a time, optionally filtered. Banned artists are only listed to admins, which get the same profiles as anyone. The artists that block the user making the request are left out for it, and not counted (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, and which artists block it.

##### Parameters

- `q` (query, optional): text that the username or the name of the artist must contain, ignoring case. Without it, every artist is listed.
- `banned` (query, optional): `true` lists only banned artists, and `false` only the rest. Non-admins never see banned artists, so `true` lists nobody to them.
- `limit` (query, optional): artists per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"artists": [
		{
			"username": "abeltesfaye",
			"biography": null, // or text
			"city": "Toronto", // or null
			"followers": 356 // banned followers are not counted
		},
		{
			"username": "travisscott",
			"biography": "Rapper and producer from Houston. Founder of Cactus Jack Records.", // or null
			"city": "Houston", // or null
			"followers": 1284 // banned followers are not counted
		}
	],
	"total": 5,
	"nextCursor": "travisscott" // null on the last page
}
```

`followers` is the number of users that follow each artist (banned ones are not counted).

`total` is the number of artists that match, counting every page. `nextCursor` is the username of the last artist of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of artists, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `banned` is not `true` or `false`, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.

</details>

### Follows

Users follow artists. Anyone can see the artists a user follows. Each artist sees who follows it; everyone else, admins included, only sees how many followers an artist has, in `followers` of the artist profile.

<details>
<summary><h4>List who I follow — <code>GET /api/users/me/following</code> 🔑</h4></summary>

Lists the public profiles of the artists followed by the user that owns the token, sorted by username, one page at a time. Banned artists are left out, and not counted. The artists that block the user are shown as not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): artists per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.
- `includeTimestamps` (query, optional): `true` to also get when the user followed each artist (`followedAt`), `false` (the default) to leave it out.

##### Example response

```json
{
	"following": [
		{
			"username": "abeltesfaye",
			"name": "The Weeknd",
			"avatarUrl": "https://images.example.com/avatars/abeltesfaye.jpg", // or null
			"followedAt": "2024-03-11T17:20:00.000Z" // only with includeTimestamps=true
		},
		{
			"username": "travisscott",
			"name": "Travis Scott",
			"avatarUrl": null,
			"followedAt": "2023-11-02T08:45:12.000Z" // only with includeTimestamps=true
		}
	],
	"total": 14,
	"nextCursor": "travisscott" // null on the last page
}
```

Each artist is given as its public user profile. Its artist profile is read with `GET /api/artists/:username`. `followedAt` is when the user followed the artist, only sent with `includeTimestamps=true`.

`total` is the number of artists the user follows, counting every page. `nextCursor` is the username of the last artist of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of the artists the user follows, how many it follows in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `includeTimestamps` is neither `true` nor `false`, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>List who a user follows — <code>GET /api/users/:username/following</code></h4></summary>

Lists the public profiles of the artists followed by the user with the given username, sorted by username, one page at a time. Follows are public, so anyone can list them. Banned artists are left out, and not counted. Banned users are only found by admins. The artists that block the user making the request are shown as not found, and a user that blocks it follows nobody for it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, and who blocks it.

##### Parameters

- `username` (path): the username of the user.
- `limit` (query, optional): artists per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.
- `includeTimestamps` (query, optional): `true` to also get when the user followed each artist (`followedAt`), `false` (the default) to leave it out.

##### Example response

```json
{
	"following": [
		{
			"username": "abeltesfaye",
			"name": "The Weeknd",
			"avatarUrl": "https://images.example.com/avatars/abeltesfaye.jpg", // or null
			"followedAt": "2024-03-11T17:20:00.000Z" // only with includeTimestamps=true
		},
		{
			"username": "travisscott",
			"name": "Travis Scott",
			"avatarUrl": null,
			"followedAt": "2023-11-02T08:45:12.000Z" // only with includeTimestamps=true
		}
	],
	"total": 14,
	"nextCursor": "travisscott" // null on the last page
}
```

Each artist is given as its public user profile. Its artist profile is read with `GET /api/artists/:username`. `followedAt` is when the user followed the artist, only sent with `includeTimestamps=true`.

`total` is the number of artists the user follows, counting every page. `nextCursor` is the username of the last artist of the page, or `null` on the last page.

##### Response codes

- `200`: the user was found. Returns one page of the artists it follows, how many it follows in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `includeTimestamps` is neither `true` nor `false`, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no user with that username, or it is banned and the user making the request is not an admin.

</details>

<details>
<summary><h4>Check my follow — <code>GET /api/artists/:username/follow</code> 🔑</h4></summary>

Whether the user that owns the token follows the artist with the given username. The artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the artist.

##### Example response

```json
{
	"following": true
}
```

`following` is `true` if the user follows the artist.

##### Response codes

- `200`: returns whether the user follows the artist.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no such artist (the user does not exist, is not an artist, or is banned), or it blocks the user making the request.

</details>

<details>
<summary><h4>Follow an artist — <code>POST /api/artists/:username/follow</code> 🔑</h4></summary>

Makes the user that owns the token follow the artist with the given username. The artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the artist to follow. It cannot be the user making the request.

##### Response codes

- `204`: the user now follows the artist. Returns nothing.
- `400`: the artist is the user making the request.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no such artist (the user does not exist, is not an artist, or is banned), or it blocks the user making the request.
- `409`: the user already follows the artist.

</details>

<details>
<summary><h4>Unfollow an artist — <code>DELETE /api/artists/:username/follow</code> 🔑</h4></summary>

Makes the user that owns the token stop following the artist with the given username. The artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the artist to unfollow.

##### Response codes

- `204`: the user no longer follows the artist. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no such artist (the user does not exist, is not an artist, or is banned), or it blocks the user making the request.
- `409`: the user does not follow the artist.

</details>

<details>
<summary><h4>List my followers — <code>GET /api/artists/me/followers</code> 🔑</h4></summary>

Lists the public profiles of the users that follow the artist that owns the token, sorted by username, one page at a time. Only the artist can list them: everyone else gets how many there are from `followers` in `GET /api/artists/:username`. Banned followers are left out, and not counted. The followers that block the artist are shown as not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): followers per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.
- `includeTimestamps` (query, optional): `true` to also get when each user followed the artist (`followedAt`), `false` (the default) to leave it out.

##### Example response

```json
{
	"followers": [
		{
			"username": "hugo",
			"name": "Hugo García Sánchez",
			"avatarUrl": "https://images.example.com/avatars/hugo.jpg", // or null
			"followedAt": "2024-03-11T17:20:00.000Z" // only with includeTimestamps=true
		},
		{
			"username": "marco",
			"name": "Marco Benavides Rubia",
			"avatarUrl": null, // or the URL of the profile picture
			"followedAt": "2024-06-02T21:04:37.000Z" // only with includeTimestamps=true
		}
	],
	"total": 1284,
	"nextCursor": "marco" // null on the last page
}
```

Each follower is given as its public user profile. `followedAt` is when the user followed the artist, only sent with `includeTimestamps=true`.

`total` is the number of followers of the artist, counting every page. `nextCursor` is the username of the last follower of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of the followers of the artist, how many it has in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `includeTimestamps` is neither `true` nor `false`, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or is not an artist.

</details>

### Blocks

Any user can block any other one. Blocking also removes the follows between both users, in either direction. Unblocking undoes the rest, but not the follows. The likes, comments, wanna gos and beens they already had are kept.

**What the blocked user sees of the user that blocks it:**

- The user that blocks it is shown as **not found** wherever a user is returned: `GET /api/users/:username`, `GET /api/users`, the lists of follows and likes, and the users of `GET /api/search`. That is, as:

  ```json
  {
  	"username": "hugo", // its real username
  	"name": "User not found",
  	"avatarUrl": "https://<project>.supabase.co/storage/v1/object/public/images/user-not-found.webp",
  	"settings": { "showFollowing": false, "showLikedPosts": false } // only where settings are returned
  }
  ```

- In `GET /api/search`, an artist that blocks it is returned with type `user`.
- Its artist profile is not found (`404` from `GET /api/artists/:username`), and it is left out of `GET /api/artists`, so it can't be followed.
- `GET /api/users/:username/following` and `/liked-posts` of the user that blocks it are empty.
- Its posts and dates are left out of every list, the feed and the search. They are not found (`404`) when asked for by id, so they can't be liked, commented on, or marked as been or wanna go.
- Its comments, on any post, are left out of the lists of comments and replies. They are not found (`404`) when asked for by id, so they can't be replied to.
- It can't be mentioned in a post (`404`, as a user that is not an artist).

**What the user that blocks sees of the blocked user:** everything, as usual. It can still interact with it. Only `GET /api/feed` and the posts and dates of `GET /api/search` leave out the blocked user's content.

Both users can still report each other. Admins see users as they are, in the endpoints that show them more.

<details>
<summary><h4>List who I block — <code>GET /api/users/me/blocked</code> 🔑</h4></summary>

Lists the public profiles of the users blocked by the user that owns the token, sorted by username, one page at a time. Banned users are left out, and not counted.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): users per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.
- `includeTimestamps` (query, optional): `true` to also get when the user blocked each one (`blockedAt`), `false` (the default) to leave it out.

##### Example response

```json
{
	"blocked": [
		{
			"username": "hugo",
			"name": "Hugo García Sánchez",
			"avatarUrl": "https://images.example.com/avatars/hugo.jpg", // or null
			"blockedAt": "2024-03-11T17:20:00.000Z" // only with includeTimestamps=true
		},
		{
			"username": "marco",
			"name": "User not found", // marco blocks the user back
			"avatarUrl": "https://<project>.supabase.co/storage/v1/object/public/images/user-not-found.webp",
			"blockedAt": "2024-06-02T21:04:37.000Z" // only with includeTimestamps=true
		}
	],
	"total": 2,
	"nextCursor": "marco" // null on the last page
}
```

Each user is given as its public user profile, or as not found if it blocks the user back (see [Blocks](#blocks)). `blockedAt` is when the user blocked it, only sent with `includeTimestamps=true`.

`total` is the number of users the user blocks, counting every page. `nextCursor` is the username of the last user of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of the users the user blocks, how many it blocks in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `includeTimestamps` is neither `true` nor `false`, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>Check my block — <code>GET /api/users/:username/block</code> 🔑</h4></summary>

Whether the user that owns the token blocks the user with the given username.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user.

##### Example response

```json
{
	"blocked": true
}
```

`blocked` is `true` if the user blocks the other one. Whether the other one blocks the user is never told.

##### Response codes

- `200`: returns whether the user blocks the other one.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no user with that username.

</details>

<details>
<summary><h4>Block a user — <code>POST /api/users/:username/block</code> 🔑</h4></summary>

Makes the user that owns the token block the user with the given username. Neither of them follows the other one any more.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user to block. It cannot be the user making the request.

##### Response codes

- `204`: the user now blocks the other one. Returns nothing.
- `400`: the user to block is the user making the request.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no such user (it does not exist, or is banned).
- `409`: the user already blocks the other one.

</details>

<details>
<summary><h4>Unblock a user — <code>DELETE /api/users/:username/block</code> 🔑</h4></summary>

Makes the user that owns the token stop blocking the user with the given username, even if it is banned. The follows removed when blocking are not restored.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `username` (path): the username of the user to unblock.

##### Response codes

- `204`: the user no longer blocks the other one. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no user with that username.
- `409`: the user does not block the other one.

</details>

### Posts

Artists announce concerts in posts. A post has one date (a single) or several (a tour), and each date is a concert at a venue, read with the [Concerts](#concerts) endpoints. Everyone sees the same posts, except for `liked`, which tells whether the user making the request likes each one (see [Likes](#likes)). The posts of banned artists are left out of every list, and only admins find them by id.

<details>
<summary><h4>List posts — <code>GET /api/posts</code></h4></summary>

Lists posts, newest first, one page at a time, optionally filtered. The posts of banned artists are left out, even for admins. The posts of the artists that block the user making the request are left out for it, and not counted (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request likes each post, and which artists block it.

##### Parameters

- `artists` (query, optional): comma separated usernames (e.g. `travisscott,abeltesfaye`). Only the posts created by, or mentioning, at least one of these artists are listed.
- `genres` (query, optional): comma separated [genres](#genres) (e.g. `Rap,Rock`), written as in the list. Only the posts with one of these genres are listed. Unknown genres are a `400`.
- `type` (query, optional): `tour` lists only the posts with several dates, and `single` only those with one.
- `max_age_rating` (query, optional): an integer. Only the posts without age rating, or with one up to this age, are listed.
- `created_after` (query, optional): a date, `YYYY-MM-DD`. Only the posts created on this day (UTC) or later are listed.
- `created_before` (query, optional): a date, `YYYY-MM-DD`. Only the posts created on this day (UTC) or earlier are listed. If it is before `created_after`, no post is listed.
- `location` (query, optional): a point, as `lat,lng` in degrees (e.g. `40.4168,-3.7038`). Must be sent together with `max_distance`. Only the posts with a date at a venue at most `max_distance` meters away are listed.
- `max_distance` (query, optional): how far from `location` the venue of a date can be, in meters. Must be sent together with `location`. Dates at venues without location (custom venues) are never near.
- `starts_after` (query, optional): a date, `YYYY-MM-DD`. Only the posts with a date starting on this day or later, in the local time of its venue, are listed.
- `starts_before` (query, optional): a date, `YYYY-MM-DD`. Only the posts with a date starting on this day or earlier, in the local time of its venue, are listed. Send the same day as `starts_after` for the posts with a date on that day.
- `min_price` (query, optional): a non-negative integer. Only the posts with a date whose most expensive ticket (or its only price) costs at least this are listed.
- `max_price` (query, optional): a non-negative integer. Only the posts with a date whose cheapest ticket (or its only price) costs at most this are listed. Dates without prices never match a price.
- `limit` (query, optional): posts per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"posts": [
		{
			"id": 7,
			"title": "UTOPIA – Circus Maximus Tour: Madrid",
			"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // or null
			"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // or null
			"themeColor": "#8c5a2b", // hex color
			"genre": "Hip-Hop", // one of the genres, or null
			"ageRating": null, // 0 to 99, or null
			"commentsEnabled": true,
			"owner": "travisscott",
			"creationDate": "2024-05-14T10:00:00.000Z",
			"mentions": [], // usernames of the mentioned artists, may be empty
			"dates": [3, 4],
			"likes": 312,
			"comments": 27,
			"liked": false // always false without a token
		}
	],
	"total": 48,
	"nextCursor": 7 // null on the last page
}
```

`bannerUrl` is the URL of the banner picture and `themeColor` the color of the post. `ageRating` is the minimum recommended age, or `null`. `owner` is the username of the artist that created the post, and `creationDate` when it was created. `mentions` are the usernames of the artists mentioned in the post, sorted (banned ones are left out). `dates` are the ids of the dates (concerts) of the post, by start time; they are listed by `GET /api/posts/:id/dates`, and each one is found by `GET /api/dates/:id`. `likes` is the number of users that like the post, and `comments` the number of comments on it that reply to none (those of banned users are not counted in either); they are listed by `GET /api/posts/:id/likes` (for the artist) and `GET /api/posts/:id/comments`. `liked` is `true` if the user making the request likes the post: it is always `false` without a token, or for banned users.

The filters of the dates (`location` and `max_distance`, `starts_after`, `starts_before`, `min_price` and `max_price`) must all be met by the same date: a tour in Madrid in June and in Paris in December is not listed for Madrid in December.

`total` is the number of posts that match, counting every page. `nextCursor` is the id of the last post of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of posts, how many match in total, and the cursor of the next page.
- `400`: `limit` or `max_age_rating` is not an integer, `after` is not a positive integer, a date is not valid, `type` is not `tour` or `single`, a genre is not of the app, `min_price` or `max_price` is not a non-negative integer, `location` or `max_distance` is not valid or only one of them is sent, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.

</details>

<details>
<summary><h4>Create a post — <code>POST /api/posts</code> 🔑</h4></summary>

Creates a post owned by the artist that owns the token, with its dates (concerts) and the artists it mentions. Only artists can create posts. The dates cannot be added, changed or deleted later: they are deleted with the post. Artists that block the user cannot be mentioned (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Body

```json
{
	"title": "UTOPIA – Circus Maximus Tour: Madrid",
	"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // optional, or null
	"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // optional, up to 512 characters, or null
	"themeColor": "#8c5a2b", // hex color
	"genre": "Hip-Hop", // optional, one of the genres, or null
	"ageRating": null, // optional, 0 to 99, or null
	"commentsEnabled": true, // optional, default true
	"mentions": [], // optional, usernames of up to 20 artists, default []
	"dates": [ // 1 to 100 concerts
		{
			"venue": { // where the concert takes place
				"name": "WiZink Center",
				"location": { "lat": 40.4240, "lng": -3.6717 }, // optional, degrees, or null for a custom venue
				"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // optional, JSON object up to 1 KB, or null
			},
			"startTime": "2024-07-30T21:00", // YYYY-MM-DDTHH:MM[:SS], local time of the venue
			"endTime": null, // optional, same format, not before startTime, or null
			"minPrice": 76, // optional, 0 to 32767, or null
			"maxPrice": 451, // optional, 0 to 32767, not below minPrice, or null
			"ticketsUrl": "https://www.wizinkcenter.es" // optional, up to 512 characters, or null
		},
		{
			"venue": { "name": "WiZink Center", "location": { "lat": 40.4240, "lng": -3.6717 }, "meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } },
			"startTime": "2024-07-31T21:00",
			"minPrice": 76,
			"maxPrice": 451,
			"ticketsUrl": "https://www.wizinkcenter.es"
		}
	]
}
```

- `title` (required): non-empty text.
- `themeColor` (required): the color of the post, as a hex color (e.g. `#8c5a2b`).
- `dates` (required): the concerts of the post, from 1 to 100. Each one has:
  - `venue` (required): where the concert takes place, usually taken from Photon. It has:
    - `name` (required): the name of the venue, as non-empty text up to 200 characters.
    - `location` (optional): where the venue is, as `{ "lat", "lng" }` in degrees, with `lat` from -90 to 90 and `lng` from -180 to 180, or `null`. Default `null`. A venue without location (a custom venue, typed by the artist) shows no map and is never matched by the distance filters.
    - `meta` (optional): display-only extras of the venue, as a JSON object of at most 1 KB (e.g. its OpenStreetMap id, city and country), returned as sent, or `null`. Default `null`.
  - `startTime` (required): when the concert starts, in the local time of the venue, as `YYYY-MM-DDTHH:MM` or `YYYY-MM-DDTHH:MM:SS` (e.g. `2024-07-30T21:00`). A time zone (`Z`, `+01:00`) is accepted but ignored, so everyone sees the time at the venue.
  - `endTime` (optional): when the concert ends, in the same format, not before `startTime`. Default `null`.
  - `minPrice` and `maxPrice` (optional): the cheapest and the most expensive ticket, as integers from 0 to 32767, with `minPrice` not above `maxPrice`. Default `null`.
  - `ticketsUrl` (optional): where to buy tickets, as non-empty text up to 512 characters. Default `null`.
- `description` (optional): non-empty text, or `null`. Default `null`.
- `bannerUrl` (optional): URL of the banner picture, as non-empty text up to 512 characters, or `null`. Default `null`.
- `genre` (optional): one of the [genres](#genres), saved as sent, or `null`. Default `null`. Unknown genres are a `400`.
- `ageRating` (optional): the minimum recommended age, as an integer from 0 to 99, or `null`. Default `null`.
- `commentsEnabled` (optional): whether users can comment on the post. Default `true`.
- `mentions` (optional): the usernames of up to 20 artists mentioned in the post, not including the user making the request. Repeated usernames are saved once. Default `[]`.

##### Example response

```json
{
	"post": {
		"id": 7,
		"title": "UTOPIA – Circus Maximus Tour: Madrid",
		"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // or null
		"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // or null
		"themeColor": "#8c5a2b", // hex color
		"genre": "Hip-Hop", // one of the genres, or null
		"ageRating": null, // 0 to 99, or null
		"commentsEnabled": true,
		"owner": "travisscott",
		"creationDate": "2024-05-14T10:00:00.000Z",
		"mentions": [], // usernames of the mentioned artists, may be empty
		"dates": [3, 4],
		"likes": 0,
		"comments": 0,
		"liked": false
	}
}
```

`owner` is the user making the request, and `creationDate` is now. `mentions` are the usernames of the mentioned artists, sorted. `dates` are the ids of the dates created, by start time, `likes` and `comments` are `0`, and `liked` is `false`.

##### Response codes

- `201`: the post was created with its dates and mentions. Returns the new post.
- `400`: a field is missing or not valid (including a `genre` that is not of the app, a `venue` without `name`, with an invalid `location`, or with a `meta` that is not a JSON object of at most 1 KB), or `mentions` includes the user making the request.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an artist, or is banned.
- `404`: the user making the request has not signed up yet, or a mentioned artist does not exist (or is banned). Nothing is created.

</details>

<details>
<summary><h4>Get a post — <code>GET /api/posts/:id</code></h4></summary>

The post with the given id, the same for everyone except for `liked`. The posts of banned artists are only found by admins. The posts of the artists that block the user making the request are not found by it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, whether it likes the post, and whether its artist blocks it.

##### Parameters

- `id` (path): the id of the post.

##### Example response

```json
{
	"post": {
		"id": 7,
		"title": "UTOPIA – Circus Maximus Tour: Madrid",
		"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // or null
		"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // or null
		"themeColor": "#8c5a2b", // hex color
		"genre": "Hip-Hop", // one of the genres, or null
		"ageRating": null, // 0 to 99, or null
		"commentsEnabled": true,
		"owner": "travisscott",
		"creationDate": "2024-05-14T10:00:00.000Z",
		"mentions": [], // usernames of the mentioned artists, may be empty
		"dates": [3, 4],
		"likes": 312,
		"comments": 27,
		"liked": false // always false without a token
	}
}
```

`bannerUrl` is the URL of the banner picture and `themeColor` the color of the post. `ageRating` is the minimum recommended age, or `null`. `owner` is the username of the artist that created the post, and `creationDate` when it was created. `mentions` are the usernames of the artists mentioned in the post, sorted (banned ones are left out). `dates` are the ids of the dates (concerts) of the post, by start time; they are listed by `GET /api/posts/:id/dates`, and each one is found by `GET /api/dates/:id`. `likes` is the number of users that like the post, and `comments` the number of comments on it that reply to none (those of banned users are not counted in either); they are listed by `GET /api/posts/:id/likes` (for the artist) and `GET /api/posts/:id/comments`. `liked` is `true` if the user making the request likes the post: it is always `false` without a token, or for banned users.

##### Response codes

- `200`: the post was found. Returns it.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no post with that id, or its artist is banned and the user making the request is not an admin, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>Delete a post — <code>DELETE /api/posts/:id</code> 🔑</h4></summary>

Deletes the post with the given id, along with its dates (concerts), mentions, comments, likes and reports. Only the artist that created it and admins can delete it. Admins can also delete the posts of banned artists.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the post.

##### Response codes

- `204`: the post was deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is neither the artist of the post nor an admin, or is banned.
- `404`: the user making the request has not signed up yet, or there is no post with that id.

</details>

### Concerts

The dates of a post are its concerts, each at a venue. They are created with their post and deleted with it: they cannot be created, changed or deleted on their own. Everyone sees the same dates, admins included, and the dates of the posts of banned artists are hidden from everyone.

<details>
<summary><h4>List dates — <code>GET /api/dates</code></h4></summary>

Lists the dates of every post by start time, one page at a time, optionally filtered. The dates of the posts of banned artists are left out, even for admins. The dates of the artists that block the user making the request are left out for it, and not counted (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know which artists block the user making the request.

##### Parameters

- `location` (query, optional): the point to search around, as `lat,lng` in degrees (e.g. `40.4168,-3.7038`). Must be sent together with `max_distance`.
- `max_distance` (query, optional): how far from `location` the venue of a date can be, in meters. Must be sent together with `location`. Dates at venues without location (custom venues) are left out.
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
			"venue": {
				"name": "WiZink Center",
				"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
				"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
			},
			"startTime": "2024-07-30T21:00:00", // local time of the venue
			"endTime": null, // or the end time
			"minPrice": 76, // or null
			"maxPrice": 451, // or null
			"ticketsUrl": "https://www.wizinkcenter.es" // or null
		},
		{
			"id": 13,
			"post": 7,
			"venue": {
				"name": "WiZink Center",
				"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
				"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
			},
			"startTime": "2024-07-31T21:00:00", // local time of the venue
			"endTime": null, // or the end time
			"minPrice": 76, // or null
			"maxPrice": 451, // or null
			"ticketsUrl": "https://www.wizinkcenter.es" // or null
		}
	],
	"total": 86,
	"nextCursor": 13 // null on the last page
}
```

`post` is the id of the post that announces the date. `venue` is where the date takes place: its `name`, its `location` in degrees (`null` for a custom venue, typed by the artist, which has no map) and its `meta`, the display-only extras sent when the post was created (`null` if none). `startTime` and `endTime` are in the local time of the venue, without time zone, and `endTime` is `null` if not set. `minPrice` and `maxPrice` are the cheapest and the most expensive ticket, and `ticketsUrl` is where to buy them; each one is `null` if not set.

`total` is the number of dates that match, counting every page. `nextCursor` is the id of the last date of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of dates, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, `location`, `max_distance` or a date is not valid, only one of `location` and `max_distance` is sent, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.

</details>

<details>
<summary><h4>Get a date — <code>GET /api/dates/:id</code></h4></summary>

The date with the given id. The dates of the posts of banned artists are only found by admins. The dates of the artists that block the user making the request are not found by it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, and whether the artist blocks it.

##### Parameters

- `id` (path): the id of the date.

##### Example response

```json
{
	"date": {
		"id": 12,
		"post": 7,
		"venue": {
			"name": "WiZink Center",
			"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
			"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
		},
		"startTime": "2024-07-30T21:00:00", // local time of the venue
		"endTime": null, // or the end time
		"minPrice": 76, // or null
		"maxPrice": 451, // or null
		"ticketsUrl": "https://www.wizinkcenter.es" // or null
	}
}
```

`post` is the id of the post that announces the date. `venue` is where the date takes place: its `name`, its `location` in degrees (`null` for a custom venue, typed by the artist, which has no map) and its `meta`, the display-only extras sent when the post was created (`null` if none). `startTime` and `endTime` are in the local time of the venue, without time zone, and `endTime` is `null` if not set. `minPrice` and `maxPrice` are the cheapest and the most expensive ticket, and `ticketsUrl` is where to buy them; each one is `null` if not set.

##### Response codes

- `200`: the date was found. Returns it.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no date with that id, or the artist of its post is banned and the user making the request is not an admin, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>List a post's dates — <code>GET /api/posts/:id/dates</code></h4></summary>

Lists the dates of a post by start time, one page at a time. The posts of banned artists are not found, even by admins. The posts of the artists that block the user making the request are not found by it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the artist of the post blocks the user making the request.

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
			"venue": {
				"name": "WiZink Center",
				"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
				"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
			},
			"startTime": "2024-07-30T21:00:00", // local time of the venue
			"endTime": null, // or the end time
			"minPrice": 76, // or null
			"maxPrice": 451, // or null
			"ticketsUrl": "https://www.wizinkcenter.es" // or null
		},
		{
			"id": 13,
			"post": 7,
			"venue": {
				"name": "WiZink Center",
				"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
				"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
			},
			"startTime": "2024-07-31T21:00:00", // local time of the venue
			"endTime": null, // or the end time
			"minPrice": 76, // or null
			"maxPrice": 451, // or null
			"ticketsUrl": "https://www.wizinkcenter.es" // or null
		}
	],
	"total": 2,
	"nextCursor": null // null on the last page
}
```

`post` is the id of the post that announces the date. `venue` is where the date takes place: its `name`, its `location` in degrees (`null` for a custom venue, typed by the artist, which has no map) and its `meta`, the display-only extras sent when the post was created (`null` if none). `startTime` and `endTime` are in the local time of the venue, without time zone, and `endTime` is `null` if not set. `minPrice` and `maxPrice` are the cheapest and the most expensive ticket, and `ticketsUrl` is where to buy them; each one is `null` if not set.

`total` is the number of dates of the post, counting every page. `nextCursor` is the id of the last date of the page, or `null` on the last page.

##### Response codes

- `200`: the post was found. Returns one page of its dates, how many it has in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no post with that id, or its artist is banned, or its artist blocks the user making the request.

</details>

### Likes

Users like posts. Each user sees whether it likes a post (also in `liked` of every post), and the artist of a post sees who likes it; everyone else, admins included, only sees how many likes a post has. The posts a user likes are public: anyone can list them.

<details>
<summary><h4>Check my like — <code>GET /api/posts/:id/like</code> 🔑</h4></summary>

Whether the user that owns the token likes the post with the given id. The posts of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the post.

##### Example response

```json
{
	"liked": true
}
```

`liked` is `true` if the user likes the post.

##### Response codes

- `200`: returns whether the user likes the post.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no post with that id, or its artist is banned, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>Like a post — <code>POST /api/posts/:id/like</code> 🔑</h4></summary>

Makes the user that owns the token like the post with the given id. The posts of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the post.

##### Response codes

- `204`: the user now likes the post. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no post with that id, or its artist is banned, or its artist blocks the user making the request.
- `409`: the user already likes the post.

</details>

<details>
<summary><h4>Unlike a post — <code>DELETE /api/posts/:id/like</code> 🔑</h4></summary>

Makes the user that owns the token stop liking the post with the given id. The posts of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the post.

##### Response codes

- `204`: the user no longer likes the post. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no post with that id, or its artist is banned, or its artist blocks the user making the request.
- `409`: the user does not like the post.

</details>

<details>
<summary><h4>Get a post's likes — <code>GET /api/posts/:id/likes</code></h4></summary>

How many users like a post. The artist of the post also gets who they are: their public profiles, sorted by username, one page at a time. Banned users are left out, and not counted, even for admins. The posts of banned artists are not found, even by admins. The posts of the artists that block the user making the request are not found by it, and the users that block the artist are shown to it as not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): needed by the artist of the post to get the list of users.

##### Parameters

- `id` (path): the id of the post.
- `limit` (query, optional): users per page, from 1 to 100 (out of range values are clamped). Default `20`. Only used for the artist of the post.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned. Only used for the artist of the post.
- `includeTimestamps` (query, optional): `true` to also get when each user liked the post (`likedAt`), `false` (the default) to leave it out. Only used for the artist of the post.

##### Example response

For the artist of the post:

```json
{
	"likes": [
		{
			"username": "hugo",
			"name": "Hugo García Sánchez",
			"avatarUrl": "https://images.example.com/avatars/hugo.jpg", // or null
			"likedAt": "2024-05-20T12:31:09.000Z" // only with includeTimestamps=true
		},
		{
			"username": "marco",
			"name": "Marco Benavides Rubia",
			"avatarUrl": null, // or the URL of the profile picture
			"likedAt": "2024-05-14T10:02:44.000Z" // only with includeTimestamps=true
		}
	],
	"total": 312,
	"nextCursor": "marco" // null on the last page
}
```

For anyone else, admins included:

```json
{
	"total": 312
}
```

Each user is given as its public profile. `likedAt` is when the user liked the post, only sent with `includeTimestamps=true`.

`total` is the number of users that like the post, counting every page. `nextCursor` is the username of the last user of the page, or `null` on the last page.

##### Response codes

- `200`: the post was found. Returns how many users like it, plus one page of them and the cursor of the next page if the user making the request is its artist.
- `400`: `limit` is not an integer, `includeTimestamps` is neither `true` nor `false`, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no post with that id, or its artist is banned, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>List my liked posts — <code>GET /api/users/me/liked-posts</code> 🔑</h4></summary>

Lists the posts liked by the user that owns the token, the latest liked first, one page at a time. The posts of banned artists are left out, and not counted. So are those of the artists that block the user (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): posts per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.
- `includeTimestamps` (query, optional): `true` to also get when the user liked each post (`likedAt`), `false` (the default) to leave it out.

##### Example response

```json
{
	"posts": [
		{
			"id": 7,
			"title": "UTOPIA – Circus Maximus Tour: Madrid",
			"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // or null
			"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // or null
			"themeColor": "#8c5a2b", // hex color
			"genre": "Hip-Hop", // one of the genres, or null
			"ageRating": null, // 0 to 99, or null
			"commentsEnabled": true,
			"owner": "travisscott",
			"creationDate": "2024-05-14T10:00:00.000Z",
			"mentions": [], // usernames of the mentioned artists, may be empty
			"dates": [3, 4],
			"likes": 312,
			"comments": 27,
			"liked": true, // always true here
			"likedAt": "2024-05-20T12:31:09.000Z" // only with includeTimestamps=true
		}
	],
	"total": 9,
	"nextCursor": 7 // null on the last page
}
```

Each post is given as in `GET /api/posts`. `bannerUrl` is the URL of the banner picture and `themeColor` the color of the post. `ageRating` is the minimum recommended age, or `null`. `owner` is the username of the artist that created the post, and `creationDate` when it was created. `mentions` are the usernames of the artists mentioned in the post, sorted (banned ones are left out). `dates` are the ids of the dates (concerts) of the post, by start time. `likes` is the number of users that like the post, and `comments` the number of comments on it that reply to none (those of banned users are not counted in either). `liked` is always `true`, as the user likes every post listed. `likedAt` is when the user liked the post, only sent with `includeTimestamps=true`.

`total` is the number of posts the user likes, counting every page. `nextCursor` is the id of the last post of the page, or `null` on the last page. The next page starts after the like of that post: if the user unlikes it (or it is deleted) before then, the next page comes back empty.

##### Response codes

- `200`: returns one page of the posts the user likes, how many it likes in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, `includeTimestamps` is neither `true` nor `false`, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>List a user's liked posts — <code>GET /api/users/:username/liked-posts</code></h4></summary>

Lists the posts liked by the user with the given username, the latest liked first, one page at a time. Likes are public, so anyone can list them. The posts of banned artists are left out, and not counted. Banned users are only found by admins. The posts of the artists that block the user making the request are left out too, and a user that blocks it likes nothing for it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, whether it likes each post, and who blocks it.

##### Parameters

- `username` (path): the username of the user.
- `limit` (query, optional): posts per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.
- `includeTimestamps` (query, optional): `true` to also get when the user liked each post (`likedAt`), `false` (the default) to leave it out.

##### Example response

```json
{
	"posts": [
		{
			"id": 7,
			"title": "UTOPIA – Circus Maximus Tour: Madrid",
			"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // or null
			"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // or null
			"themeColor": "#8c5a2b", // hex color
			"genre": "Hip-Hop", // one of the genres, or null
			"ageRating": null, // 0 to 99, or null
			"commentsEnabled": true,
			"owner": "travisscott",
			"creationDate": "2024-05-14T10:00:00.000Z",
			"mentions": [], // usernames of the mentioned artists, may be empty
			"dates": [3, 4],
			"likes": 312,
			"comments": 27,
			"liked": false, // whether the user making the request likes it, always false without a token
			"likedAt": "2024-05-20T12:31:09.000Z" // only with includeTimestamps=true
		}
	],
	"total": 9,
	"nextCursor": 7 // null on the last page
}
```

Each post is given as in `GET /api/posts`. `bannerUrl` is the URL of the banner picture and `themeColor` the color of the post. `ageRating` is the minimum recommended age, or `null`. `owner` is the username of the artist that created the post, and `creationDate` when it was created. `mentions` are the usernames of the artists mentioned in the post, sorted (banned ones are left out). `dates` are the ids of the dates (concerts) of the post, by start time. `likes` is the number of users that like the post, and `comments` the number of comments on it that reply to none (those of banned users are not counted in either). `liked` is `true` if the user making the request (not the one in the path) likes the post: it is always `false` without a token, or for banned users. `likedAt` is when the user in the path liked the post, only sent with `includeTimestamps=true`.

`total` is the number of posts the user likes, counting every page. `nextCursor` is the id of the last post of the page, or `null` on the last page. The next page starts after the like of that post: if the user unlikes it (or it is deleted) before then, the next page comes back empty.

##### Response codes

- `200`: the user was found. Returns one page of the posts it likes, how many it likes in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, `includeTimestamps` is neither `true` nor `false`, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no user with that username, or it is banned and the user making the request is not an admin.

</details>

### Comments

Users comment on posts, and reply to comments. Everyone sees the same comments, admins included: the comments of banned users, and those on the posts of banned artists, are hidden from everyone.

<details>
<summary><h4>Comment on a post — <code>POST /api/posts/:id/comments</code> 🔑</h4></summary>

Makes the user that owns the token comment on the post with the given id, or reply to one of its comments. The post must have its comments enabled. Neither the posts of the artists that block the user, nor the comments of the users that block it, are found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Parameters

- `id` (path): the id of the post.

##### Body

```json
{
	"content": "What time does the show start?", // up to 2000 characters
	"parent": null // optional, the id of a comment of the same post to reply to, or null
}
```

- `content` (required): non-empty text, up to 2000 characters.
- `parent` (optional): the id of the comment of the same post this one replies to, or `null` if it replies to none. Default `null`.

##### Example response

```json
{
	"comment": {
		"id": 123,
		"content": "What time does the show start?",
		"author": "marco",
		"post": 7,
		"parent": null, // or the id of the comment it replies to
		"creationDate": "2024-07-29T18:42:10.000Z",
		"replies": 0,
		"authorIsArtist": false
	}
}
```

`author` is the username of the user who wrote the comment, `post` the id of the commented post, and `parent` the id of the comment it replies to, or `null`. `creationDate` is when it was written. `replies` is the number of replies to it (those of banned users are not counted), listed by `GET /api/comments/:id/replies`. `authorIsArtist` is whether its author is an artist.

##### Response codes

- `201`: the comment was created. Returns the new comment.
- `400`: `content` is missing or not valid, or `parent` is not an id.
- `401`: the token is missing or invalid.
- `403`: the post has its comments disabled, or the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no post with that id (or its artist is banned), or the `parent` comment is not found on the post (or its author blocks the user making the request), or the artist of the post blocks the user making the request.

</details>

<details>
<summary><h4>List a post's comments — <code>GET /api/posts/:id/comments</code></h4></summary>

Lists the comments on a post that reply to no other comment, oldest first, one page at a time. The comments of banned users are left out, even for admins. The comments of the users that block the user making the request are left out for it, and not counted, and the posts of the artists that block it are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know who blocks the user making the request.

##### Parameters

- `id` (path): the id of the post.
- `limit` (query, optional): comments per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"comments": [
		{
			"id": 123,
			"content": "What time does the show start?",
			"author": "marco",
			"post": 7,
			"parent": null, // or the id of the comment it replies to
			"creationDate": "2024-07-29T18:42:10.000Z",
			"replies": 3,
			"authorIsArtist": false
		}
	],
	"total": 27,
	"nextCursor": 123 // null on the last page
}
```

`author` is the username of the user who wrote the comment, `post` the id of the commented post, and `parent` the id of the comment it replies to, or `null`. `creationDate` is when it was written. `replies` is the number of replies to it (those of banned users are not counted), listed by `GET /api/comments/:id/replies`. `authorIsArtist` is whether its author is an artist.

`total` is the number of comments on the post that reply to no other, counting every page. `nextCursor` is the id of the last comment of the page, or `null` on the last page.

##### Response codes

- `200`: the post was found. Returns one page of its comments, how many it has in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no post with that id, or its artist is banned, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>Get a comment — <code>GET /api/comments/:id</code></h4></summary>

The comment with the given id. The comments of banned users, and those on the posts of banned artists, are only found by admins. The comments of the users that block the user making the request are not found by it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know whether the user making the request is an admin, and whether the author blocks it.

##### Parameters

- `id` (path): the id of the comment.

##### Example response

```json
{
	"comment": {
		"id": 123,
		"content": "What time does the show start?",
		"author": "marco",
		"post": 7,
		"parent": null, // or the id of the comment it replies to
		"creationDate": "2024-07-29T18:42:10.000Z",
		"replies": 3,
		"authorIsArtist": false
	}
}
```

`author` is the username of the user who wrote the comment, `post` the id of the commented post, and `parent` the id of the comment it replies to, or `null`. `creationDate` is when it was written. `replies` is the number of replies to it (those of banned users are not counted), listed by `GET /api/comments/:id/replies`. `authorIsArtist` is whether its author is an artist.

##### Response codes

- `200`: the comment was found. Returns it.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no comment with that id, or its author or the artist of its post is banned and the user making the request is not an admin, or its author blocks the user making the request.

</details>

<details>
<summary><h4>List a comment's replies — <code>GET /api/comments/:id/replies</code></h4></summary>

Lists the replies to a comment, oldest first, one page at a time. The replies of banned users are left out, even for admins. The replies of the users that block the user making the request are left out for it, and the comments of those users are not found (see [Blocks](#blocks)). `total` still counts every reply.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to know who blocks the user making the request.

##### Parameters

- `id` (path): the id of the comment.
- `limit` (query, optional): replies per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"replies": [
		{
			"id": 124,
			"content": "At 9 pm, both nights.",
			"author": "hugo",
			"post": 7,
			"parent": 123, // or null if it replies to none
			"creationDate": "2024-07-29T19:05:47.000Z",
			"replies": 0,
			"authorIsArtist": false
		}
	],
	"total": 3,
	"nextCursor": 124 // null on the last page
}
```

`author` is the username of the user who wrote the comment, `post` the id of the commented post, and `parent` the id of the comment it replies to, or `null`. `creationDate` is when it was written. `replies` is the number of replies to it (those of banned users are not counted), listed by `GET /api/comments/:id/replies`. `authorIsArtist` is whether its author is an artist.

`total` is the number of replies to the comment, counting every page. `nextCursor` is the id of the last reply of the page, or `null` on the last page.

##### Response codes

- `200`: the comment was found. Returns one page of its replies, how many it has in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no comment with that id, its author is banned, or the artist of its post is banned, or its author blocks the user making the request.

</details>

<details>
<summary><h4>Delete a comment — <code>DELETE /api/comments/:id</code> 🔑</h4></summary>

Deletes the comment with the given id, along with its replies. Only its author, the artist of its post and admins can delete it. Admins can also delete the comments of banned users.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the comment.

##### Response codes

- `204`: the comment was deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is neither the author of the comment, the artist of its post nor an admin, or is banned.
- `404`: the user making the request has not signed up yet, or there is no comment with that id.

</details>

<details>
<summary><h4>List my comments — <code>GET /api/users/me/comments</code> 🔑</h4></summary>

Lists the comments written by the user that owns the token, replies included, oldest first, one page at a time. The comments on the posts of banned artists are left out, and not counted.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): comments per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"comments": [
		{
			"id": 31,
			"content": "See you in Madrid!",
			"author": "oscar", // always the user that owns the token
			"post": 7,
			"parent": null, // or the id of the comment it replies to
			"creationDate": "2024-05-20T12:31:09.000Z",
			"replies": 2,
			"authorIsArtist": false
		}
	],
	"total": 14,
	"nextCursor": 31 // null on the last page
}
```

Each comment is given as in `GET /api/comments/:id`. `total` is the number of comments of the user, counting every page. `nextCursor` is the id of the last comment of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of the comments of the user, how many it wrote in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

### Been and Wanna go

Users mark the dates they have been to, optionally rating them, and the dates they want to go to. Each user only sees its own marks, except the artist of the post, who sees who marked its dates.

<details>
<summary><h4>Check if I have been — <code>GET /api/dates/:id/been</code> 🔑</h4></summary>

Whether the user that owns the token has been to the date with the given id, and its rating. The dates of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the date.

##### Example response

```json
{
	"been": true,
	"rating": 5 // 1 to 5, or null if not rated (or not been)
}
```

`been` is `true` if the user marked the date as been. `rating` is the rating it gave, from 1 to 5, or `null` if it did not rate it (or has not been).

##### Response codes

- `200`: returns whether the user has been to the date, and its rating.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>Mark as been — <code>POST /api/dates/:id/been</code> 🔑</h4></summary>

Marks that the user that owns the token has been to the date with the given id, optionally rating it. The dates of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Parameters

- `id` (path): the id of the date.

##### Body

```json
{
	"rating": 5 // optional, 1 to 5, or null to not rate it
}
```

- `rating` (optional): the rating of the date, an integer from 1 to 5, or `null` to not rate it. Default `null`. The body can be left out.

##### Response codes

- `204`: the date is now marked as been. Returns nothing.
- `400`: `rating` is not an integer from 1 to 5, nor `null`.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.
- `409`: the user already marked the date as been.

</details>

<details>
<summary><h4>Unmark as been — <code>DELETE /api/dates/:id/been</code> 🔑</h4></summary>

Removes the been mark, and its rating, of the user that owns the token on the date with the given id. The dates of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the date.

##### Response codes

- `204`: the mark was removed. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.
- `409`: the user has not marked the date as been.

</details>

<details>
<summary><h4>Check if I want to go — <code>GET /api/dates/:id/wannago</code> 🔑</h4></summary>

Whether the user that owns the token wants to go to the date with the given id. The dates of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the date.

##### Example response

```json
{
	"wannago": true
}
```

`wannago` is `true` if the user marked that it wants to go to the date.

##### Response codes

- `200`: returns whether the user wants to go to the date.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>Mark as wanna go — <code>POST /api/dates/:id/wannago</code> 🔑</h4></summary>

Marks that the user that owns the token wants to go to the date with the given id. The dates of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the date.

##### Response codes

- `204`: the date is now marked as wanna go. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.
- `409`: the user already marked the date as wanna go.

</details>

<details>
<summary><h4>Unmark as wanna go — <code>DELETE /api/dates/:id/wannago</code> 🔑</h4></summary>

Removes the wanna go mark of the user that owns the token on the date with the given id. The dates of the artists that block the user are not found (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the date.

##### Response codes

- `204`: the mark was removed. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.
- `409`: the user has not marked the date as wanna go.

</details>

<details>
<summary><h4>List a date's beens — <code>GET /api/dates/:id/beens</code></h4></summary>

How many users have been to a date, and the average of their ratings. The artist of the post of the date also gets who they are and the rating each gave, sorted by username, one page at a time. Banned users are left out, and not counted nor averaged, even for admins. The dates of the posts of banned artists are not found, even by admins. The dates of the artists that block the user making the request are not found by it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): needed by the artist of the post to get the list of users, and read to know whether the artist blocks the user making the request.

##### Parameters

- `id` (path): the id of the date.
- `limit` (query, optional): users per page, from 1 to 100 (out of range values are clamped). Default `20`. Only used for the artist of the post.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned. Only used for the artist of the post.

##### Example response

For the artist of the post:

```json
{
	"beens": [
		{
			"username": "hugo",
			"rating": 5 // 1 to 5, or null if not rated
		},
		{
			"username": "marco",
			"rating": null // or 1 to 5
		}
	],
	"avgRating": 4.25, // or null if no one rated it
	"total": 87,
	"nextCursor": "marco" // null on the last page
}
```

For anyone else, admins included:

```json
{
	"total": 87,
	"avgRating": 4.25 // or null if no one rated it
}
```

`total` is the number of users that have been to the date, counting every page. `avgRating` is the average of every rating given, not only those of the page: users that did not rate the date are left out of it, and it is `null` if none did. `nextCursor` is the username of the last user of the page, or `null` on the last page.

##### Response codes

- `200`: the date was found. Returns how many users have been to it and their average rating, plus one page of them and the cursor of the next page if the user making the request is the artist of its post.
- `400`: `limit` is not an integer, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>List a date's wanna gos — <code>GET /api/dates/:id/wannagos</code></h4></summary>

How many users want to go to a date. The artist of the post of the date also gets who they are: their usernames, sorted, one page at a time. Banned users are left out, and not counted, even for admins. The dates of the posts of banned artists are not found, even by admins. The dates of the artists that block the user making the request are not found by it (see [Blocks](#blocks)).

##### Headers

- `Authorization: Bearer <token>` (optional): needed by the artist of the post to get the list of users, and read to know whether the artist blocks the user making the request.

##### Parameters

- `id` (path): the id of the date.
- `limit` (query, optional): users per page, from 1 to 100 (out of range values are clamped). Default `20`. Only used for the artist of the post.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned. Only used for the artist of the post.

##### Example response

For the artist of the post:

```json
{
	"wannagos": ["hugo", "marco"],
	"total": 154,
	"nextCursor": "marco" // null on the last page
}
```

For anyone else, admins included:

```json
{
	"total": 154
}
```

`wannagos` are the usernames of the users of the page. `total` is the number of users that want to go to the date, counting every page. `nextCursor` is the username of the last user of the page, or `null` on the last page.

##### Response codes

- `200`: the date was found. Returns how many users want to go to it, plus one page of their usernames and the cursor of the next page if the user making the request is the artist of its post.
- `400`: `limit` is not an integer, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.
- `404`: there is no date with that id, or the artist of its post is banned, or its artist blocks the user making the request.

</details>

<details>
<summary><h4>List the dates I have been to — <code>GET /api/users/me/beens</code> 🔑</h4></summary>

Lists the dates the user that owns the token has been to, with its ratings, sorted by id, one page at a time. The dates of the posts of banned artists are left out, and not counted.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): dates per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"dates": [
		{
			"id": 12,
			"post": 7,
			"venue": {
				"name": "WiZink Center",
				"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
				"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
			},
			"startTime": "2024-07-30T21:00:00", // local time of the venue
			"endTime": null, // or the end time
			"minPrice": 76, // or null
			"maxPrice": 451, // or null
			"ticketsUrl": "https://www.wizinkcenter.es", // or null
			"rating": 5 // 1 to 5, or null if not rated
		}
	],
	"total": 3,
	"nextCursor": 12 // null on the last page
}
```

Each date is given as in `GET /api/dates/:id`, plus the user's `rating`. `total` is the number of dates the user has been to, counting every page. `nextCursor` is the id of the last date of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of the dates the user has been to, how many in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

<details>
<summary><h4>List the dates I want to go to — <code>GET /api/users/me/wannagos</code> 🔑</h4></summary>

Lists the dates the user that owns the token wants to go to, sorted by id, one page at a time. The dates of the posts of banned artists are left out, and not counted.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `limit` (query, optional): dates per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"dates": [
		{
			"id": 12,
			"post": 7,
			"venue": {
				"name": "WiZink Center",
				"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
				"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
			},
			"startTime": "2024-07-30T21:00:00", // local time of the venue
			"endTime": null, // or the end time
			"minPrice": 76, // or null
			"maxPrice": 451, // or null
			"ticketsUrl": "https://www.wizinkcenter.es", // or null
			"markedAt": "2024-05-20T12:31:09.000Z"
		}
	],
	"total": 5,
	"nextCursor": 12 // null on the last page
}
```

Each date is given as in `GET /api/dates/:id`, plus `markedAt`, when the user marked it. `total` is the number of dates the user wants to go to, counting every page. `nextCursor` is the id of the last date of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of the dates the user wants to go to, how many in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet.

</details>

### Reports

Users report users, posts, comments and dates to the admins. Once made, a report is only seen by admins, who delete it when it is resolved. Each user can report each thing once.

<details>
<summary><h4>Report a user — <code>POST /api/users/:username/report</code> 🔑</h4></summary>

Makes the user that owns the token report the user with the given username.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Parameters

- `username` (path): the username of the user to report. It cannot be the user making the request.

##### Body

```json
{
	"reason": "Impersonating Travis Scott." // up to 1000 characters
}
```

- `reason` (required): why the user is reported, as non-empty text up to 1000 characters.

##### Example response

```json
{
	"report": {
		"id": 41,
		"reporter": "oscar",
		"reason": "Impersonating Travis Scott.",
		"creationDate": "2024-07-29T21:15:00.000Z",
		"target": { "user": "travisscott_oficial" } // a single key: user, post, comment or date
	}
}
```

`reporter` is the username of the user who made the report, and `creationDate` when it was made. `target` has a single key, the kind of thing reported: `user` (its username), `post`, `comment` or `date` (their ids).

##### Response codes

- `201`: the report was made. Returns the new report.
- `400`: `reason` is missing or not valid, or the user reports itself.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, or there is no such user (or it is banned).
- `409`: the user already reported this user.

</details>

<details>
<summary><h4>Report a post — <code>POST /api/posts/:id/report</code> 🔑</h4></summary>

Makes the user that owns the token report the post with the given id.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Parameters

- `id` (path): the id of the post.

##### Body

```json
{
	"reason": "Same dates posted twice." // up to 1000 characters
}
```

- `reason` (required): why the post is reported, as non-empty text up to 1000 characters.

##### Example response

```json
{
	"report": {
		"id": 42,
		"reporter": "oscar",
		"reason": "Same dates posted twice.",
		"creationDate": "2024-07-29T21:15:00.000Z",
		"target": { "post": 8 } // a single key: user, post, comment or date
	}
}
```

`reporter` is the username of the user who made the report, and `creationDate` when it was made. `target` has a single key, the kind of thing reported: `user` (its username), `post`, `comment` or `date` (their ids).

##### Response codes

- `201`: the report was made. Returns the new report.
- `400`: `reason` is missing or not valid.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no post with that id, or its artist is banned.
- `409`: the user already reported this post.

</details>

<details>
<summary><h4>Report a comment — <code>POST /api/comments/:id/report</code> 🔑</h4></summary>

Makes the user that owns the token report the comment with the given id.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Parameters

- `id` (path): the id of the comment.

##### Body

```json
{
	"reason": "Spam: ticket resale links." // up to 1000 characters
}
```

- `reason` (required): why the comment is reported, as non-empty text up to 1000 characters.

##### Example response

```json
{
	"report": {
		"id": 43,
		"reporter": "oscar",
		"reason": "Spam: ticket resale links.",
		"creationDate": "2024-07-29T21:15:00.000Z",
		"target": { "comment": 125 } // a single key: user, post, comment or date
	}
}
```

`reporter` is the username of the user who made the report, and `creationDate` when it was made. `target` has a single key, the kind of thing reported: `user` (its username), `post`, `comment` or `date` (their ids).

##### Response codes

- `201`: the report was made. Returns the new report.
- `400`: `reason` is missing or not valid.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no comment with that id, its author is banned, or the artist of its post is banned.
- `409`: the user already reported this comment.

</details>

<details>
<summary><h4>Report a date — <code>POST /api/dates/:id/report</code> 🔑</h4></summary>

Makes the user that owns the token report the date with the given id.

##### Headers

- `Authorization: Bearer <token>`
- `Content-Type: application/json`

##### Parameters

- `id` (path): the id of the date.

##### Body

```json
{
	"reason": "The WiZink Center is now called Movistar Arena." // up to 1000 characters
}
```

- `reason` (required): why the date is reported, as non-empty text up to 1000 characters.

##### Example response

```json
{
	"report": {
		"id": 44,
		"reporter": "oscar",
		"reason": "The WiZink Center is now called Movistar Arena.",
		"creationDate": "2024-07-29T21:15:00.000Z",
		"target": { "date": 12 } // a single key: user, post, comment or date
	}
}
```

`reporter` is the username of the user who made the report, and `creationDate` when it was made. `target` has a single key, the kind of thing reported: `user` (its username), `post`, `comment` or `date` (their ids).

##### Response codes

- `201`: the report was made. Returns the new report.
- `400`: `reason` is missing or not valid.
- `401`: the token is missing or invalid.
- `403`: the user making the request is banned.
- `404`: the user making the request has not signed up yet, there is no date with that id, or the artist of its post is banned.
- `409`: the user already reported this date.

</details>

<details>
<summary><h4>List reports — <code>GET /api/reports</code> 🛡️</h4></summary>

Lists the reports made by users, newest first, one page at a time, optionally only those of a kind of target, or of one target. Reports of and by banned users are listed too.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `type` (query, optional): `user`, `post`, `comment` or `date`. Only the reports of this kind of target are listed.
- `target_id` (query, optional): the username (for `user`) or the id (for the rest) of the reported thing. Only its reports are listed. Must be sent together with `type`.
- `limit` (query, optional): reports per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"reports": [
		{
			"id": 44,
			"reporter": "oscar",
			"reason": "The WiZink Center is now called Movistar Arena.",
			"creationDate": "2024-07-29T21:15:00.000Z",
			"target": { "date": 12 } // a single key: user, post, comment or date
		},
		{
			"id": 43,
			"reporter": "oscar",
			"reason": "Spam: ticket resale links.",
			"creationDate": "2024-07-29T21:15:00.000Z",
			"target": { "comment": 125 } // a single key: user, post, comment or date
		}
	],
	"total": 12,
	"nextCursor": 43 // null on the last page
}
```

`reporter` is the username of the user who made the report, and `creationDate` when it was made. `target` has a single key, the kind of thing reported: `user` (its username), `post`, `comment` or `date` (their ids).

`total` is the number of reports that match, counting every page. `nextCursor` is the id of the last report of the page, or `null` on the last page.

##### Response codes

- `200`: returns one page of reports, how many match in total, and the cursor of the next page.
- `400`: `limit` is not an integer, `after` is not a positive integer, `type` is not valid, `target_id` is sent without `type` or is not an id, or a parameter is sent more than once.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.

</details>

<details>
<summary><h4>Delete a report — <code>DELETE /api/reports/:id</code> 🛡️</h4></summary>

Deletes the report with the given id, once it is resolved.

##### Headers

- `Authorization: Bearer <token>`

##### Parameters

- `id` (path): the id of the report.

##### Response codes

- `204`: the report was deleted. Returns nothing.
- `401`: the token is missing or invalid.
- `403`: the user making the request is not an admin, or is banned.
- `404`: there is no report with that id.

</details>

### Search and Feed

Users, artists, posts and dates found together, by relevance, and the personalized feed of posts.

<details>
<summary><h4>Search — <code>GET /api/search</code></h4></summary>

Searches users, artists, posts and dates at once, one page at a time, the most relevant first. Users and artists are found by their username or name, and posts by their title or the names of their artists (the one that created them or those they mention). Dates are found by place: with `location` and `max_distance`, the upcoming dates (starting today or later) at venues that close are listed too, the closest first. Banned users and their content are left out, even for admins. The posts and dates of the artists in a block with the user making the request, in either direction, are left out for it, and the users that block it are shown as not found, as type `user` (see [Blocks](#blocks)).

What comes first: how well the text matches (the whole username, name or title, then those that start with it or have a word that does, then those that only contain it), then what the user making the request follows (artists, and their posts and dates), likes (posts) or wants to go to (dates), and then the most followed artists and the most liked posts.

##### Headers

- `Authorization: Bearer <token>` (optional): only read to rank first what the user making the request follows, likes or wants to go to, to know whether it likes each post, and to know who it is in a block with.

##### Parameters

- `q` (query): the text searched, ignoring case, from 1 to 100 characters (spaces around it are not counted).
- `location` (query, optional): the point to look for dates around, as `lat,lng` in degrees (e.g. `40.4168,-3.7038`), usually where the text searched is. Must be sent together with `max_distance`. Without it, no date is listed.
- `max_distance` (query, optional): how far from `location` the venue of a date can be, in meters. Must be sent together with `location`. Dates at venues without location (custom venues) are left out.
- `limit` (query, optional): results per page, from 1 to 100 (out of range values are clamped). Default `20`.
- `after` (query, optional): the `nextCursor` of the previous page, to get the next one. Without it, the first page is returned.

##### Example response

```json
{
	"results": [
		{
			"type": "artist", // or "user"
			"user": {
				"username": "travisscott",
				"name": "Travis Scott",
				"avatarUrl": "https://images.example.com/avatars/travisscott.jpg" // or null
			}
		},
		{
			"type": "post",
			"post": {
				"id": 7,
				"title": "UTOPIA – Circus Maximus Tour: Madrid",
				"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // or null
				"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // or null
				"themeColor": "#8c5a2b", // hex color
				"genre": "Hip-Hop", // one of the genres, or null
				"ageRating": null, // 0 to 99, or null
				"commentsEnabled": true,
				"owner": "travisscott",
				"creationDate": "2024-05-14T10:00:00.000Z",
				"mentions": [], // usernames of the mentioned artists, may be empty
				"dates": [12, 13],
				"likes": 312,
				"comments": 27,
				"liked": false // always false without a token
			}
		},
		{
			"type": "date",
			"date": {
				"id": 12,
				"post": 7,
				"venue": {
					"name": "WiZink Center",
					"location": { "lat": 40.4240, "lng": -3.6717 }, // degrees, or null for a custom venue
					"meta": { "osmId": 5130, "city": "Madrid", "country": "Spain" } // as sent, or null
				},
				"startTime": "2024-07-30T21:00:00", // local time of the venue
				"endTime": null, // or the end time
				"minPrice": 76, // or null
				"maxPrice": 451, // or null
				"ticketsUrl": "https://www.wizinkcenter.es" // or null
			}
		}
	],
	"total": 23,
	"nextCursor": 20 // null on the last page
}
```

Each result has a `type` and the thing found, as the other endpoints show it. `user` and `artist` results have the public profile of the user in `user`: `artist` ones are artists, whose artist profile is read with `GET /api/artists/:username`. `post` results have the post in `post`: its `owner` and `mentions` are usernames, `dates` the ids of its dates, `likes` and `comments` how many there are, and `liked` whether the user making the request likes it. `date` results have the date in `date`: `post` is the id of its post (read it with `GET /api/posts/:id`) and `venue` its venue (`name`, `location` and `meta`), and its times are in the local time of the venue.

`total` is the number of results, counting every page. As the results are sorted by relevance, `nextCursor` is the number of results shown so far (this page and the previous ones), or `null` on the last page.

##### Response codes

- `200`: returns one page of results, how many there are in total, and the cursor of the next page.
- `400`: `q` is missing, empty or longer than 100 characters, `limit` is not an integer, `after` is not a non-negative integer, `location` or `max_distance` is not valid or only one of them is sent, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.

</details>

<details>
<summary><h4>Feed — <code>GET /api/feed</code></h4></summary>

Posts with upcoming concerts for the user making the request, drawn at random but weighted by what it likes. Each request draws again, so the feed is not paginated: send the ids of the posts already shown in `seen` and they are left out. The posts of banned artists and the user's own posts are left out too. So are the posts of the artists in a block with the user, in either direction (see [Blocks](#blocks)).

How each post is weighted: every post scores 2, plus the weight the user gives to its genre (see below), plus 25 for each artist the user follows among the artist that created it and those it mentions. A post with twice the score is twice as likely to come first. Without a token every post scores the same, so the feed is random.

The weights of the genres of a user always sum 100. At sign up its 3 favorite genres get 25 each and the other 19 share the remaining 25. They change on their own as the user uses the app: liking a post adds 1 to its genre, wanting to go to a concert adds 2, and having been to one adds 3 (whatever the rating); undoing any of them subtracts the same. After each change the weights are scaled back to 100, so the other genres go down a little and recent activity counts more than old one. Posts without genre only score the base and the follows.

##### Headers

- `Authorization: Bearer <token>` (optional): to weight the posts by what the user likes and follows, to know whether it likes each post, and to leave out the artists in a block with it.

##### Parameters

- `seen` (query, optional): comma separated ids of the posts already shown (e.g. `7,12,3`), up to 500. They are left out.
- `limit` (query, optional): posts to draw, from 1 to 100 (out of range values are clamped). Default `20`.

##### Example response

```json
{
	"posts": [
		{
			"id": 7,
			"title": "UTOPIA – Circus Maximus Tour: Madrid",
			"description": "Two nights at the WiZink Center, July 30 and 31. The only stop in Spain.", // or null
			"bannerUrl": "https://images.example.com/banners/circus-maximus-madrid.jpg", // or null
			"themeColor": "#8c5a2b", // hex color
			"genre": "Hip-Hop", // one of the genres, or null
			"ageRating": null, // 0 to 99, or null
			"commentsEnabled": true,
			"owner": "travisscott",
			"creationDate": "2024-05-14T10:00:00.000Z",
			"mentions": [], // usernames of the mentioned artists, may be empty
			"dates": [12, 13],
			"likes": 312,
			"comments": 27,
			"liked": false // always false without a token
		}
	]
}
```

`posts` are in the order drawn, with the same shape as in `GET /api/posts`. Fewer posts than `limit` means that there are no more to show.

##### Response codes

- `200`: returns the posts drawn.
- `400`: `limit` is not an integer, `seen` has something that is not a positive integer or more than 500 ids, or a parameter is sent more than once.
- `401`: the token sent is invalid.
- `403`: the user making the request is banned.

</details>

## Errors

Every error is returned as `{ "error": "message" }`, with its HTTP status code. The message says what went wrong, for developers; it is not meant to be shown to users.

```json
{
	"error": "User not found"
}
```

An unexpected error is answered with `500` and `{ "error": "Internal error" }`.

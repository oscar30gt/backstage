import { API } from "@/lib/api/endpoints";
import {
    type AccountRes,
    type ArtistRequestRes,
    type ArtistRes,
    type PostRes,
    type Timestamped,
    type UserRes,
} from "@/lib/api/types";

/** Most items asked for in each page, so long lists take as few requests as they can. */
const PAGE_SIZE = 100;

/**
 * Everything the app keeps about the logged user that it can list: their account, their artist
 * request and profile, and their lists. Comments and concert marks aren't there, as no endpoint
 * lists them by user.
 */
export interface PersonalData {

    /**
     * Account, with the roles and every setting.
     */
    account: AccountRes;

    /**
     * Request to become an artist.
     */
    artistRequest: ArtistRequestRes;

    /**
     * Artist profile, `null` for a user that isn't an artist.
     */
    artist: ArtistRes | null;

    /**
     * Posts of the artist, newest first. Empty for a user that isn't an artist.
     */
    posts: PostRes[];

    /**
     * Artists followed, with when.
     */
    following: Timestamped<UserRes, "followedAt">[];

    /**
     * Posts liked, the latest liked first, with when.
     */
    likedPosts: Timestamped<PostRes, "likedAt">[];

    /**
     * Users blocked, with when.
     */
    blocked: Timestamped<UserRes, "blockedAt">[];
}

/** Every item of a list, asking for one page after another. */
async function everyPage<T, C>(fetchPage: (after?: C) => Promise<{ items: T[]; nextCursor: C | null }>): Promise<T[]> {
    const items: T[] = [];
    let after: C | undefined;
    do {
        const page = await fetchPage(after);
        items.push(...page.items);
        after = page.nextCursor ?? undefined;
    } while (after !== undefined);
    return items;
}

/**
 * Loads the personal information of the logged user, its parts at once.
 *
 * @throws {ApiError} when a part can't be loaded.
 */
export async function collectPersonalData(): Promise<PersonalData> {

    const { user: account } = await API.getMyProfile();
    const lists = { limit: PAGE_SIZE, includeTimestamps: true };

    const [{ artistRequest }, artist, posts, following, likedPosts, blocked] = await Promise.all([
        API.getMyArtistRequest(),
        account.isArtist ? API.getMyArtistProfile().then((res) => res.artist) : null,
        account.isArtist
            ? everyPage((after?: number) => API.listPosts({ artists: [account.username], limit: PAGE_SIZE, after })
                .then((page) => ({ items: page.posts, nextCursor: page.nextCursor })))
            : [],
        everyPage((after?: string) => API.listMyFollowing({ ...lists, after }).then((page) => ({ items: page.following, nextCursor: page.nextCursor }))),
        everyPage((after?: number) => API.listMyLikedPosts({ ...lists, after }).then((page) => ({ items: page.posts, nextCursor: page.nextCursor }))),
        everyPage((after?: string) => API.listMyBlocked({ ...lists, after }).then((page) => ({ items: page.blocked, nextCursor: page.nextCursor }))),
    ]);

    return { account, artistRequest, artist, posts, following, likedPosts, blocked };
}

// ---- HTML ----

/** Text made safe to put inside HTML. */
const escape = (value: unknown) => String(value)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;").replaceAll("'", "&#39;");

/** A date and time as it's read, e.g. `"Oct 30, 2026, 9:00 AM"`, or `"—"` without one. */
const when = (date: string | null | undefined) => date
    ? new Date(date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : "—";

/** A value of a row, `"—"` if there's none. */
const shown = (value: unknown) => value === null || value === undefined || value === "" ? "—" : escape(value);

/** A card of rows, each a label and its value (already escaped). */
const rows = (entries: [string, string][]) => `<dl>${entries.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${value}</dd></div>`).join("")}</dl>`;

/** A section, with how many items it has when it's a list. */
const section = (title: string, body: string, count?: number) =>
    `<section><h2>${escape(title)}${count === undefined ? "" : ` <span>${count}</span>`}</h2>${body}</section>`;

/** A list of items, or a line saying there are none. */
const list = <T>(items: T[], item: (value: T) => string, empty: string) =>
    items.length === 0 ? `<p class="empty">${escape(empty)}</p>` : `<ul>${items.map((value) => `<li>${item(value)}</li>`).join("")}</ul>`;

/** A user of a list: name, username, and when the relation started. */
const userItem = (user: UserRes, date: string | undefined, verb: string) =>
    `<strong>${escape(user.name)}</strong> <span class="muted">@${escape(user.username)}</span><small>${escape(verb)} ${escape(when(date))}</small>`;

/** A post of a list: title, its details, and what else is said of it. */
const postItem = (post: PostRes, extra: string) =>
    `<strong>${escape(post.title)}</strong> <span class="muted">#${post.id}</span>`
    + `<small>${[post.genre, `${post.likes} likes`, `${post.comments} comments`, extra].filter(Boolean).map(escape).join(" · ")}</small>`;

/** Styles of the page: those of the app, black with white text in DM Sans. */
const STYLE = `
* { box-sizing: border-box; }
body { background: #000; color: #fff; font-family: "DM Sans", sans-serif; line-height: 1.4; margin: 0; padding: 2rem 1rem 3rem; }
main { display: flex; flex-direction: column; gap: 1rem; margin: 0 auto; max-width: 40rem; }
header h1 { font-size: 2.45rem; margin: 0; }
header p, .muted, small, .empty, dt { color: #fff9; }
section { background: #222; border: 1px solid #ffffff20; border-radius: 1.5rem; padding: 1rem 1.25rem; }
h2 { font-size: 1.15rem; margin: 0 0 0.75rem; }
h2 span { background: #5557; border-radius: 999px; font-size: 0.8125rem; margin-left: 0.25rem; padding: 0.1rem 0.5rem; vertical-align: middle; }
dl { display: flex; flex-direction: column; gap: 0.5rem; margin: 0; }
dl div { display: flex; gap: 1rem; justify-content: space-between; }
dd { margin: 0; overflow-wrap: anywhere; text-align: right; white-space: pre-line; }
ul { list-style: none; margin: 0; padding: 0; }
li { border-top: 1px solid #ffffff26; padding: 0.5rem 0; }
li:first-child { border-top: none; padding-top: 0; }
small { display: block; font-size: 0.8125rem; }
.empty { margin: 0; }
pre { background: #000; border-radius: 0.75rem; margin: 0; overflow-x: auto; padding: 0.75rem; }
footer { color: #fff7; font-size: 0.8125rem; text-align: center; }
`;

/**
 * The personal information as a page of its own, styled like the app, to download.
 */
export function toHtml(data: PersonalData): string {

    const { account, artistRequest, artist, posts, following, likedPosts, blocked } = data;
    const status = artistRequest.status === null ? "None" : artistRequest.status[0].toUpperCase() + artistRequest.status.slice(1);

    const sections = [
        section("Account", rows([
            ["Username", `@${escape(account.username)}`],
            ["Name", shown(account.name)],
            ["Profile picture", shown(account.avatarUrl)],
            ["Artist", account.isArtist ? "Yes" : "No"],
            ["Admin", account.isAdmin ? "Yes" : "No"],
        ])),
        section("Settings", `<pre>${escape(JSON.stringify(account.settings, null, 2))}</pre>`),
        section("Artist request", rows([["Status", escape(status)], ["Requested", escape(when(artistRequest.creationDate))]])),
        artist && section("Artist profile", rows([
            ["City", shown(artist.city)],
            ["Biography", shown(artist.biography)],
            ["Followers", escape(artist.followers)],
        ])),
        artist && section("Posts", list(posts, (post) => postItem(post, `Posted ${when(post.creationDate)}`), "No posts yet."), posts.length),
        section("Following", list(following, (user) => userItem(user, user.followedAt, "Followed"), "Not following anyone."), following.length),
        section("Liked posts", list(likedPosts, (post) => postItem(post, `Liked ${when(post.likedAt)}`), "No liked posts."), likedPosts.length),
        section("Blocked users", list(blocked, (user) => userItem(user, user.blockedAt, "Blocked"), "No blocked users."), blocked.length),
    ].filter(Boolean).join("\n");

    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Backstage · @${escape(account.username)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>${STYLE}</style>
</head>
<body>
<main>
<header>
<h1>${escape(account.name)}</h1>
<p>Your personal information on Backstage, downloaded on ${escape(when(new Date().toISOString()))}.</p>
</header>
${sections}
<footer>Comments, reports and the concerts you've been to or want to go to are not included.</footer>
</main>
</body>
</html>
`;
}

/**
 * Downloads the personal information of the logged user as an HTML file, `backstage-<username>.html`.
 *
 * @throws {ApiError} when a part can't be loaded.
 */
export async function downloadPersonalData() {

    const data = await collectPersonalData();
    const url = URL.createObjectURL(new Blob([toHtml(data)], { type: "text/html" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `backstage-${data.account.username}.html`;
    link.click();
    // After the click has started the download
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

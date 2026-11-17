import { API } from "@/lib/api/endpoints";
import {
    type AccountRes,
    type ArtistRequestRes,
    type ArtistRes,
    type CommentRes,
    type DateRes,
    type PostRes,
    type Timestamped,
    type UserRes,
} from "@/lib/api/types";

import { DEFAULT_SETTINGS } from "../_hooks/useSettings";

/** Most items asked for in each page, so long lists take as few requests as they can. */
const PAGE_SIZE = 100;

/**
 * Everything the app keeps about the logged user that it can list: their account, their artist
 * request and profile, their lists, comments and concert marks.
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
     * Comments written, replies included, oldest first.
     */
    comments: CommentRes[];

    /**
     * Concerts been to, with their ratings (1 to 5, or `null`).
     */
    beens: (DateRes & { rating: number | null })[];

    /**
     * Concerts the user wants to go to, with when they were marked.
     */
    wannaGos: (DateRes & { markedAt: string })[];

    /**
     * Users blocked, with when.
     */
    blocked: Timestamped<UserRes, "blockedAt">[];

    /**
     * Title of each post the comments and concerts are on, by id. Those that couldn't be loaded are missing.
     */
    postTitles: Map<number, string>;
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
 * Titles of the posts, by id: those already loaded, and the rest asked for one by one (each once).
 * A post that can't be loaded (e.g. deleted since) is left out.
 */
async function titlesOf(ids: number[], known: PostRes[]): Promise<Map<number, string>> {
    const titles = new Map(known.map((post) => [post.id, post.title]));
    const missing = [...new Set(ids)].filter((id) => !titles.has(id));
    const loaded = await Promise.all(missing.map((id) => API.getPost(id).then(({ post }) => post).catch(() => null)));
    for (const post of loaded) if (post) titles.set(post.id, post.title);
    return titles;
}

/**
 * Loads the personal information of the logged user, its parts at once.
 *
 * @throws {ApiError} when a part can't be loaded.
 */
export async function collectPersonalData(): Promise<PersonalData> {

    const { user: account } = await API.getMyProfile();
    const lists = { limit: PAGE_SIZE, includeTimestamps: true };

    const [{ artistRequest }, artist, posts, following, likedPosts, comments, beens, wannaGos, blocked] = await Promise.all([
        API.getMyArtistRequest(),
        account.isArtist ? API.getMyArtistProfile().then((res) => res.artist) : null,
        account.isArtist
            ? everyPage((after?: number) => API.listPosts({ artists: [account.username], limit: PAGE_SIZE, after })
                .then((page) => ({ items: page.posts, nextCursor: page.nextCursor })))
            : [],
        everyPage((after?: string) => API.listMyFollowing({ ...lists, after }).then((page) => ({ items: page.following, nextCursor: page.nextCursor }))),
        everyPage((after?: number) => API.listMyLikedPosts({ ...lists, after }).then((page) => ({ items: page.posts, nextCursor: page.nextCursor }))),
        everyPage((after?: number) => API.listMyComments({ limit: PAGE_SIZE, after }).then((page) => ({ items: page.comments, nextCursor: page.nextCursor }))),
        everyPage((after?: number) => API.listMyBeens({ limit: PAGE_SIZE, after }).then((page) => ({ items: page.dates, nextCursor: page.nextCursor }))),
        everyPage((after?: number) => API.listMyWannaGos({ limit: PAGE_SIZE, after }).then((page) => ({ items: page.dates, nextCursor: page.nextCursor }))),
        everyPage((after?: string) => API.listMyBlocked({ ...lists, after }).then((page) => ({ items: page.blocked, nextCursor: page.nextCursor }))),
    ]);

    const postIds = [...comments.map((c) => c.post), ...beens.map((d) => d.post), ...wannaGos.map((d) => d.post)];
    const postTitles = await titlesOf(postIds, [...posts, ...likedPosts]);

    return { account, artistRequest, artist, posts, following, likedPosts, comments, beens, wannaGos, blocked, postTitles };
}

// ---- Text ----

/** Text made safe to put inside HTML. */
const escape = (value: unknown) => String(value)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;").replaceAll("'", "&#39;");

/** What's shown for a missing value. */
const NONE = "-";

/** A date and time as it's read, e.g. `"Oct 30, 2026, 9:00 AM"`, or `"-"` without one. */
const when = (date: string | null | undefined) => date
    ? new Date(date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : NONE;

/** A value as text, `"-"` if there's none. */
const text = (value: string | number | null | undefined) => value === null || value === undefined || value === "" ? NONE : String(value);

/** A yes or no. */
const yesNo = (value: boolean) => value ? "Yes" : "No";

/** A rating as stars, e.g. `"★★★★☆"`, or `"-"` if not rated. */
const stars = (rating: number | null) => rating === null ? NONE : "★".repeat(rating) + "☆".repeat(5 - rating);

/** Names of the settings the app saves. */
const SETTING_NAMES: Record<string, string> = {
    showFollowing: "Show the artists I follow on my profile",
    showLikedPosts: "Show the posts I like on my profile",
};

/** A setting the app doesn't name, e.g. `"someSetting"` as `"Some setting"`. */
const settingName = (key: string) => SETTING_NAMES[key] ?? (key[0].toUpperCase() + key.slice(1).replace(/([A-Z])/g, " $1").toLowerCase());

/** A setting's value as it's read: on or off for switches. */
const settingValue = (value: unknown) => typeof value === "boolean" ? (value ? "On" : "Off") : text(typeof value === "object" ? JSON.stringify(value) : value as string);

/** Every setting with its value: the ones the app uses (with their default if never saved), then any other saved. */
function settingsOf(saved: Record<string, unknown>): [string, string][] {
    const all: Record<string, unknown> = { ...DEFAULT_SETTINGS, ...saved };
    return Object.entries(all).map(([key, value]) => [settingName(key), settingValue(value)]);
}

/** Where a concert is: its venue, and its city and country if known. */
const placeOf = (date: DateRes) => [date.venue.name, date.venue.meta?.city, date.venue.meta?.country].filter(Boolean).join(", ");

/** A request's status, e.g. `"Pending"`. */
const statusOf = (request: ArtistRequestRes) => request.status === null ? "Never asked" : request.status[0].toUpperCase() + request.status.slice(1);

// ---- HTML ----

/** A table with a header row. Cells are plain text, escaped here. */
function table(head: string[], body: string[][]) {
    const row = (cells: string[], tag: "th" | "td") => `<tr>${cells.map((cell) => `<${tag}>${escape(cell)}</${tag}>`).join("")}</tr>`;
    return `<table><thead>${row(head, "th")}</thead><tbody>${body.map((cells) => row(cells, "td")).join("")}</tbody></table>`;
}

/** A section: its heading, and its table, or a line saying it's empty. */
function section(title: string, head: string[], body: string[][], empty: string) {
    const count = body.length > 0 && head.length > 2 ? ` <small>${body.length}</small>` : "";
    return `<h2>${escape(title)}${count}</h2>\n${body.length === 0 ? `<p class="muted">${escape(empty)}</p>` : table(head, body)}`;
}

/** Styles of the page: a markdown document in the app's colors, white on black in DM Sans. */
const STYLE = `
* { box-sizing: border-box; }
body { background: #000; color: #ffffffdd; font-family: "DM Sans", sans-serif; font-size: 15px; line-height: 1.65; margin: 0; padding: 3rem 1.25rem; -webkit-font-smoothing: antialiased; }
main { margin: 0 auto; max-width: 46rem; }
h1, h2 { border-bottom: 1px solid #ffffff20; color: #fff; font-weight: 600; letter-spacing: -0.02em; line-height: 1.3; padding-bottom: 0.3em; }
h1 { font-size: 1.9rem; margin: 0 0 14px; }
h2 { font-size: 1.4rem; margin: 2.25rem 0 14px; }
h2 small { color: #ffffff77; font-size: 0.9rem; font-weight: 400; }
p { margin: 0 0 14px; }
.muted { color: #ffffff99; }
.avatar { aspect-ratio: 1; border: 1px solid #ffffff20; border-radius: 50%; display: block; margin-bottom: 1.25rem; object-fit: cover; width: 7rem; }
table { border-collapse: collapse; margin: 8px 0 24px; width: 100%; }
th, td { border-bottom: 1px solid #ffffff26; overflow-wrap: anywhere; padding: 10px 16px; text-align: left; vertical-align: top; }
th:first-child, td:first-child { padding-left: 0; }
th:last-child, td:last-child { padding-right: 0; }
th { border-bottom-color: #ffffff47; color: #ffffff99; font-size: 13px; font-weight: 700; padding-top: 6px; }
tr:last-child td { border-bottom: none; }
td { white-space: pre-line; }
hr { background: #ffffff20; border: none; height: 1px; margin: 2.5rem 0 1rem; }
footer { color: #ffffff77; font-size: 13px; }
`;

/**
 * The personal information as a page of its own, written like a markdown document in the app's
 * colors, to download.
 */
export function toHtml(data: PersonalData): string {

    const { account, artistRequest, artist, posts, following, likedPosts, comments, beens, wannaGos, blocked, postTitles } = data;
    const postTitle = (id: number) => postTitles.get(id) ?? `Post #${id}`;

    const sections = [
        section("Account", ["Field", "Value"], [
            ["Username", `@${account.username}`],
            ["Name", account.name],
            ["Profile picture", text(account.avatarUrl)],
            ["Artist", yesNo(account.isArtist)],
            ["Admin", yesNo(account.isAdmin)],
        ], ""),
        section("Settings", ["Setting", "Value"], settingsOf(account.settings), "No settings saved."),
        section("Artist request", ["Field", "Value"], [
            ["Status", statusOf(artistRequest)],
            ["Requested", when(artistRequest.creationDate)],
        ], ""),
        artist && section("Artist profile", ["Field", "Value"], [
            ["City", text(artist.city)],
            ["Biography", text(artist.biography)],
            ["Followers", String(artist.followers)],
        ], ""),
        artist && section("My posts", ["Title", "Genre", "Likes", "Comments", "Posted"],
            posts.map((post) => [post.title, text(post.genre), String(post.likes), String(post.comments), when(post.creationDate)]),
            "No posts yet."),
        section("Following", ["Artist", "Username", "Since"],
            following.map((user) => [user.name, `@${user.username}`, when(user.followedAt)]),
            "Not following anyone."),
        section("Liked posts", ["Post", "Artist", "Liked"],
            likedPosts.map((post) => [post.title, `@${post.owner}`, when(post.likedAt)]),
            "No liked posts."),
        section("Comments", ["Comment", "On", "Written"],
            comments.map((comment) => [comment.content, `${comment.parent === null ? "" : "Reply on "}${postTitle(comment.post)}`, when(comment.creationDate)]),
            "No comments."),
        section("Concerts I've been to", ["Concert", "Venue", "Date", "Rating"],
            beens.map((date) => [postTitle(date.post), placeOf(date), when(date.startTime), stars(date.rating)]),
            "No concerts marked."),
        section("Concerts I want to go to", ["Concert", "Venue", "Date", "Marked"],
            wannaGos.map((date) => [postTitle(date.post), placeOf(date), when(date.startTime), when(date.markedAt)]),
            "No concerts marked."),
        section("Blocked users", ["User", "Username", "Since"],
            blocked.map((user) => [user.name, `@${user.username}`, when(user.blockedAt)]),
            "No blocked users."),
    ].filter(Boolean).join("\n");

    const avatar = account.avatarUrl ? `<img class="avatar" src="${escape(account.avatarUrl)}" alt="">\n` : "";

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
${avatar}<h1>${escape(account.name)}</h1>
<p class="muted">Your personal information on Backstage, downloaded on ${escape(when(new Date().toISOString()))}.</p>
${sections}
<hr>
<footer>Reports you've made are not included.</footer>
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

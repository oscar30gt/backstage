// Helpers shared by the routes under /api/users. Not a route: it only converts, validates and finds users.

import type { Database } from "../../lib/database.ts";
import { assertNotBanned } from "../../middleware/auth.ts";
import { HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { UserDAO, type FoundUserVO, type UserFilter, type UserVO, type ViewedUserVO } from "../../tables/users.ts";
import { toPage } from "../pagination.ts";


// -------- Responses ------------------------------------------------------------------


/**
 * What the API shows of a user: never its auth id
 * Auth id is not sensitive, but it is for internal use and useless to the client.
 */
export type UserRes = {
    username: string;
    name: string;
    avatarUrl: string | null;
};

/**
 * What the API shows of a user to admins: the public profile, plus the moderation flags.
 */
export type ModeratedUserRes = UserRes & {
    isAdmin: boolean;
    isBanned: boolean;
};

/**
 * The settings anyone can see of a user, as they say what its profile shows.
 * The rest are only shown to the user itself.
 */
export const PUBLIC_SETTINGS = ["showFollowing", "showLikedPosts"] as const;

/**
 * What the API shows of the settings of a user to others: only the public ones it has saved.
 */
export type PublicSettingsRes = Partial<Record<typeof PUBLIC_SETTINGS[number], unknown>>;

/**
 * What the API shows of a user to itself: the public profile, plus its roles and its settings.
 * It is never banned: banned users cannot see their account.
 */
export type AccountRes = UserRes & {
    isAdmin: boolean;
    isArtist: boolean;
    settings: Record<string, unknown>;
};

/**
 * What the API shows of the artist request of a user. A request is one of:
 *
 * | Status     | Creation date | Meaning                                                     |
 * | ---------- | ------------- | ----------------------------------------------------------- |
 * | null       | null          | The user has not asked, or deleted its request.             |
 * | "pending"  | set           | Waiting for an admin.                                       |
 * | "rejected" | set           | An admin rejected it. The user must delete it to ask again. |
 * | "accepted" | null          | The user is an artist: it can't ask again.                  |
 *
 * Accepting a request clears it and creates an empty artist profile, so it shows as "accepted".
 */
export type ArtistRequestRes = {
    creationDate: Date | null;
    status: "pending" | "rejected" | "accepted" | null;
};

/** Name the users that block the viewer are shown with */
export const BLOCKED_NAME = "User not found";

/**
 * Picture the users that block the viewer are shown with, in the root of the images bucket of Supabase Storage.
 * Read when used, so SUPABASE_URL can be set after this module is loaded (e.g. by the tests).
 */
export function blockedAvatarUrl(): string {
    return `${process.env.SUPABASE_URL ?? ""}/storage/v1/object/public/images/user-not-found.webp`;
}

/**
 * Converts a UserVO to what the API shows of a user. A user that blocks the viewer (blocksViewer)
 * is shown as "User not found", with the picture of `blockedAvatarUrl`: only its username is kept.
 */
export function toProfile({ username, name, avatarUrl, ...user }: UserVO | ViewedUserVO): UserRes {
    if ("blocksViewer" in user && user.blocksViewer) return { username, name: BLOCKED_NAME, avatarUrl: blockedAvatarUrl() };
    return { username, name, avatarUrl };
}

/**
 * Converts a user listed by a search filtered by a relation (follows, followedBy, likes, blockedBy) to its public profile,
 * plus when the relation started under the given field, if asked for (includeTimestamps).
 * @param timestamp the field with the date (e.g. "followedAt"), or null to leave it out
 */
export function toRelatedProfile(user: FoundUserVO, timestamp: string | null): UserRes {
    return timestamp === null ? toProfile(user) : { ...toProfile(user), [timestamp]: user.relationDate };
}

/**
 * Converts a UserVO to what the API shows of a user to admins.
 */
export function toModerated(user: UserVO): ModeratedUserRes {
    return { ...toProfile(user), isAdmin: user.isAdmin, isBanned: user.isBanned };
}

/**
 * The public settings a user has saved, leaving out the rest. A user that blocks the viewer (blocksViewer)
 * shows every one turned off.
 */
export function toPublicSettings(user: ViewedUserVO): PublicSettingsRes {
    if (user.blocksViewer) return Object.fromEntries(PUBLIC_SETTINGS.map(key => [key, false]));
    return Object.fromEntries(PUBLIC_SETTINGS.filter(key => Object.hasOwn(user.settings, key)).map(key => [key, user.settings[key]]));
}

/**
 * Converts a UserVO to what the API shows of a user to itself.
 */
export function toAccount(user: UserVO, isArtist: boolean): AccountRes {
    return { ...toProfile(user), isAdmin: user.isAdmin, isArtist, settings: user.settings };
}

/**
 * Converts the request fields of a UserVO to what the API shows of the artist request.
 */
export function toArtistRequest(
    { artistRequestDate, artistRequestPending }: Pick<UserVO, "artistRequestDate" | "artistRequestPending">,
    isArtist: boolean
): ArtistRequestRes {
    if (isArtist) return { creationDate: null, status: "accepted" };
    if (artistRequestDate === null) return { creationDate: null, status: null };
    return { creationDate: artistRequestDate, status: artistRequestPending ? "pending" : "rejected" };
}

// -------- Lists ----------------------------------------------------------------------

/**
 * One page of the artists a user follows, as public profiles sorted by username, and how many it follows on every page.
 * Banned artists are hidden, and those that block the viewer are shown as "User not found" (see `toProfile`).
 * Shared by the routes of the artists followed by a user.
 * @param after username of the artist the page starts after, or null for the first page
 * @param includeTimestamps whether each artist also says when the user followed it (followedAt)
 * @param viewer username of the user making the request, or null if anonymous
 */
export async function listFollowing(
    db: Database, username: string, pageSize: number, after: string | null, includeTimestamps: boolean, viewer: string | null
): Promise<{ following: UserRes[]; total: number; nextCursor: string | null }> {
    const filter: UserFilter = { query: null, followedBy: username };
    // One artist more than asked tells whether there is a next page
    const users = await UserDAO.search(db, { ...filter, limit: pageSize + 1, after, viewer });
    const page = toPage(users, pageSize, "username");
    const following = page.rows.map(user => toRelatedProfile(user, includeTimestamps ? "followedAt" : null));
    return { following, total: await UserDAO.count(db, filter), nextCursor: page.nextCursor };
}

// -------- Validation -----------------------------------------------------------------

/**
 * Whether the value is a string with something other than whitespace.
 */
export const isNonemptyString = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/**
 * Whether the value is a JSON object: not null, nor an array.
 */
export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

// -------- Users of the request -------------------------------------------------------

/**
 * The user making the request. Used by the routes under /api/users/me.
 * @throws HttpError 404 if it has not signed up yet
 * @throws HttpError 403 if it is banned
 */
export async function findMe(db: Database, authId: string): Promise<UserVO> {
    const user = await UserDAO.findByAuthId(db, authId, true);
    if (!user) throw new HttpError(NOT_FOUND_404, "You have not signed up yet");
    assertNotBanned(user);
    return user;
}

/**
 * The user in the path. Used by the routes under /api/users/:username.
 * @param includeBanned whether banned users are found too. The admin routes find them, to moderate them
 * @param viewer username of the user making the request, to tell whether the user blocks it. Null if anonymous
 * @throws HttpError 404 if there is no such user
 */
export async function findUser(db: Database, username: string, includeBanned = true, viewer: string | null = null): Promise<ViewedUserVO> {
    const user = await UserDAO.findByUsername(db, username, includeBanned, viewer);
    if (!user) throw new HttpError(NOT_FOUND_404, "User not found");
    return user;
}

/**
 * The user making the request, for the public routes (behind `optionalAuth`) that depend on who asks.
 * Banned users and those that have not signed up yet are not found: they act as if they were not logged in.
 * @param authId the auth id set by `optionalAuth`, or undefined if anonymous (no query then)
 * @returns the user, or null if there is none
 */
export async function findViewer(db: Database, authId: string | undefined): Promise<UserVO | null> {
    return authId === undefined ? null : UserDAO.findByAuthId(db, authId);
}

/**
 * Whether the user making the request is an admin, for the public routes that show more to admins.
 * Banned admins are not: they act as if they were not logged in (see `findViewer`).
 * @param authId the auth id set by `optionalAuth`, or undefined if anonymous (no query then)
 */
export async function viewerIsAdmin(db: Database, authId: string | undefined): Promise<boolean> {
    return (await findViewer(db, authId))?.isAdmin ?? false;
}

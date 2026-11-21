import type { Transaction } from "../database.ts";
import { PgUserDAO } from "../impl/postgres/tables/users.ts";


// -------- Value Object (VO) interface --------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "users" table.
 *
 * All app users, including artists. Login is handled by Supabase Auth, and
 * auth_id links each user to its Supabase Auth account.
 * Settings, artist requests and moderation flags are stored on the user row.
 *
 * | Column                 | Type        | Constraints                  |
 * | ---------------------- | ----------- | ---------------------------- |
 * | username               | text        | Primary                      |
 * | name                   | text        | Up to 60 chars               |
 * | avatar_url             | url         | Nullable, up to 512 chars    |
 * | auth_id                | uuid        | Unique                       |
 * | settings               | jsonb       | Default {}, object up to 4KB |
 * | artist_request_date    | timestamptz | Nullable, set if pending     |
 * | artist_request_pending | bool        | Default false                |
 * | is_admin               | bool        | Default false                |
 * | is_banned              | bool        | Default false                |
 */
export type UserVO = {

    /** User's @ (PK). Immutable */
    username: string;

    /** User's full name */
    name: string;

    /** URL to the user's profile picture. The API only saves it: the picture is hosted elsewhere */
    avatarUrl: string | null;

    /**
     * Supabase auth ID of the user. Only the auth middlewares look users up by it;
     * the routes read it to create and delete the Supabase account
     */
    authId: string;

    /** User settings, a JSON object */
    settings: Record<string, unknown>;

    /** When the user asked for an artist profile, or null if there is no request */
    artistRequestDate: Date | null;

    /** Whether the artist request is pending. False when there is none, or it was rejected (the date is kept) */
    artistRequestPending: boolean;

    /** Indicates if the user is an administrator */
    isAdmin: boolean;

    /** Indicates if the user has been banned */
    isBanned: boolean;
}


/**
 * The fields a user can change on their own profile and settings. Missing ones stay as they are.
 * null empties the field, which the database rejects for those that are not nullable (name).
 * settings are merged: its first level keys replace the stored ones, and the rest are kept.
 */
export type UserChanges = {
    name?: string | null;
    avatarUrl?: string | null;
    settings?: Record<string, unknown>;
};

/** Fields accepted when creating a user; database defaults fill the remaining columns. */
export type NewUser = Omit<UserVO, "settings" | "artistRequestDate" | "artistRequestPending" | "isAdmin" | "isBanned"> &
    Partial<Pick<UserVO, "settings" | "artistRequestDate" | "artistRequestPending" | "isAdmin" | "isBanned">>;


/** The users a search matches, on every page */
export type UserFilter = {

    /** Text that the username or the name must contain, ignoring case. Null to list everyone */
    query: string | null;

    /** Only banned (true) or not banned (false) users. Missing to list both */
    isBanned?: boolean;

    /** Only users with (true) or without (false) a pending artist request. Missing to list both */
    pendingRequest?: boolean;

    /** Only the followers of the artist with this username. Missing to list everyone */
    follows?: string;

    /** Only the artists followed by the user with this username. Missing to list everyone */
    followedBy?: string;

    /** Only the users blocked by the user with this username. Missing to list everyone */
    blockedBy?: string;

    /** Only the users that like the post with this id. Missing to list everyone */
    likes?: number;
}

/**
 * A user read for someone (the viewer), with whether it blocks the viewer.
 * The routes show the users that block the viewer as "User not found" (see `toProfile`).
 */
export type ViewedUserVO = UserVO & {

    /** Whether the user blocks the viewer. False if the read had no viewer */
    blocksViewer: boolean;
}

/**
 * A user listed by `UserDAO.search`, with when the relation its filter asks for started.
 */
export type FoundUserVO = ViewedUserVO & {

    /**
     * When the user followed the artist (follows), was followed by the user (followedBy), liked the post (likes),
     * was blocked by the user (blockedBy), or made its pending artist request (pendingRequest true). Null without those filters
     */
    relationDate: Date | null;
}

/** A search of users, one page at a time */
export type UserSearch = UserFilter & {

    /** Maximum number of users in the page */
    limit: number;

    /** Username after which the page starts, or null for the first page */
    after: string | null;

    /** Username of the user making the request, to tell which users block it. Missing or null if anonymous */
    viewer?: string | null;
}


// -------- Data Access Object (DAO) -----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "users" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface UserDAO {

    // ---- Reads ----

    /**
     * Finds a user given its username, or null if there is none
     * @param viewer username of the user making the request, to tell whether the user blocks it. Null if anonymous
     * @returns the user, or null if there is no such user
     */
    findByUsername(t: Transaction, username: string, includeBanned?: boolean, viewer?: string | null): Promise<ViewedUserVO | null>;

    /**
     * Finds the user of a Supabase Auth account, or null if there is none. Banned users are found too.
     * Only used by the auth middlewares: the routes identify users by username.
     * @returns the user, or null if there is no such user
     */
    findByAuthId(t: Transaction, authId: string): Promise<UserVO | null>;

    /**
     * Finds the users with the given usernames, in no particular order. Those that don't exist,
     * or are banned, are left out.
     * @param viewer username of the user making the request, to tell which users block it. Null if anonymous
     * @returns the list of users
     */
    findAllByUsername(t: Transaction, usernames: string[], viewer?: string | null): Promise<ViewedUserVO[]>;

    /**
     * Lists the users whose username or name contains the query, ignoring case, one page at a time.
     * The users that block the viewer are listed too, telling it in `blocksViewer`.
     * @returns the list of users, each with when the relation of the filter started
     */
    search(t: Transaction, search: UserSearch, includeBanned?: boolean): Promise<FoundUserVO[]>;

    /**
     * Counts the users that match the filter, on every page.
     * @returns the number of users
     */
    count(t: Transaction, filter: UserFilter, includeBanned?: boolean): Promise<number>;

    // ---- Writes ----

    /**
     * Inserts a new user
     * @returns true if inserted, false if a user with that username or authentication account exists
     */
    insert(t: Transaction, vo: NewUser): Promise<boolean>;

    /**
     * Updates only the given fields of a user, in a single query.
     * @returns the updated user, or null if there is no such user
     * @throws the NOT NULL violation of the database if a non-nullable field is set to null
     */
    update(t: Transaction, username: string, changes: UserChanges): Promise<UserVO | null>;

    /**
     * Deletes a user, along with everything that references it.
     * @returns whether there was such user
     */
    delete(t: Transaction, username: string): Promise<boolean>;

    // ---- Moderation ----

    /**
     * Makes a user an administrator or removes administrator status.
     * @returns whether there is such user
     */
    setAdmin(t: Transaction, username: string, isAdmin: boolean): Promise<boolean>;

    /**
     * Bans or unbans a user.
     * @returns whether there is such user
     */
    setBanned(t: Transaction, username: string, isBanned: boolean): Promise<boolean>;

    // ---- Artist request ----

    /**
     * Sets the artist request of a user: its date and whether it is pending.
     * @returns whether there is such user
     */
    setArtistRequest(t: Transaction, username: string, date: Date | null, pending: boolean): Promise<boolean>;
}


// -------- DAO implementation -----------------------------------------------------------


export const UserDAO: UserDAO = new PgUserDAO();

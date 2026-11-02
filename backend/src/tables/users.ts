import type { Database } from "../lib/database.ts";
import { PgUserDAO } from "./impl/postgres/users.ts";


// -------- Value Object (VO) interface -------------------------------------------------


/**
 * Value Object (VO) interface for rows in the "users" table.
 *
 * All app users, including artists. Login is handled by Supabase Auth, and
 * auth_id links each user to its Supabase Auth account.
 * Settings, artist requests and moderation flags are stored on the user row.
 *
 * | Column      | Type | Constraints      |
 * | ----------- | ---- | ---------------- |
 * | username    | text | Primary          |
 * | name        | text |                  |
 * | profile_pic | text | Nullable         |
 * | auth_id     | uuid | Unique           |
 * | settings    | jsonb | Default {}      |
 * | artist_request_date | timestamptz | Nullable |
 * | artist_request_status | bool | Default false |
 * | is_admin    | bool | Default false    |
 * | banned      | bool | Default false    |
 */
export type UserVO = {

    /** User's @ (PK). Immutable */
    username: string;

    /** User's full name */
    name: string;

    /** URL to the user's profile picture. The API only saves it: the picture is hosted elsewhere */
    profilePic: string | null;

    /** Supabase auth ID of the user */
    authId: string;

    /** User profile settings */
    settings: Record<string, unknown>;

    /** Date when the user requested an artist profile, or null */
    artistRequestDate: Date | null;

    /** Whether the artist request has been accepted */
    artistRequestStatus: boolean;

    /** Indicates if the user is an administrator */
    isAdmin: boolean;

    /** Indicates if the user has been banned */
    banned: boolean;
}


/**
 * The fields a user can change on their own profile. Missing ones stay as they are.
 * null empties the field, which the database rejects for those that are not nullable (name).
 */
export type UserChanges = {
    name?: string | null;
    profilePic?: string | null;
    settings?: Record<string, unknown>;
    artistRequestDate?: Date | null;
};

/** Fields accepted when creating a user; database defaults fill the remaining columns. */
export type NewUser = Omit<UserVO, "settings" | "artistRequestDate" | "artistRequestStatus" | "isAdmin" | "banned"> &
    Partial<Pick<UserVO, "settings" | "artistRequestDate" | "artistRequestStatus" | "isAdmin" | "banned">>;


/** A search of users, one page at a time */
export type UserSearch = {

    /** Text that the username or the name must contain, ignoring case. Null to list everyone */
    query: string | null;

    /** Maximum number of users in the page */
    limit: number;

    /** Username after which the page starts, or null for the first page */
    after: string | null;
}


// ------- Data Access Object (DAO) ----------------------------------------------------


/**
 * Data Access Object (DAO) interface for the "users" table.
 * Reads hide banned users and their content, unless includeBanned is true.
 */
export interface UserDAO {

    /** Finds a user given its username, or null if there is none */
    findByUsername(db: Database, username: string, includeBanned?: boolean): Promise<UserVO | null>;

    /** Finds the user of a Supabase Auth account, or null if there is none */
    findByAuthId(db: Database, authId: string, includeBanned?: boolean): Promise<UserVO | null>;

    /** Lists the users whose username or name contains the query, ignoring case, one page at a time. */
    search(db: Database, search: UserSearch, includeBanned?: boolean): Promise<UserVO[]>;

    /** Lists all users, sorted by username. */
    findAll(db: Database, includeBanned?: boolean): Promise<UserVO[]>;

    /** Lists administrators, sorted by username. */
    findAdmins(db: Database): Promise<UserVO[]>;

    /** Lists banned users, sorted by username. */
    findBanned(db: Database): Promise<UserVO[]>;

    /** Checks whether a user is an administrator. */
    isAdmin(db: Database, username: string): Promise<boolean>;

    /** Checks whether a user is banned. */
    isBanned(db: Database, username: string): Promise<boolean>;

    /** Makes a user an administrator or removes administrator status. */
    setAdmin(db: Database, username: string, isAdmin: boolean): Promise<boolean>;

    /** Bans or unbans a user. */
    setBanned(db: Database, username: string, banned: boolean): Promise<boolean>;

    /** Accepts or rejects a user's artist request. */
    setArtistRequestStatus(db: Database, username: string, status: boolean): Promise<boolean>;

    /** Records an artist request if the user has not already requested one. */
    requestArtistByAuthId(db: Database, authId: string, date: Date): Promise<UserVO | null>;

    /**
     * Inserts a new user
     * @throws DuplicateError if a user with that username or authentication account exists
     */
    insert(db: Database, vo: NewUser): Promise<void>;

    /**
     * Updates only the given fields of the user of a Supabase Auth account, in a single query.
     * @returns the updated user, or null if the account has no user
     * @throws the NOT NULL violation of the database if a non-nullable field is set to null
     */
    updateByAuthId(db: Database, authId: string, changes: UserChanges): Promise<UserVO | null>;

    /**
     * Deletes the user of a Supabase Auth account, along with everything that references it.
     * @returns whether the account had a user
     */
    deleteByAuthId(db: Database, authId: string): Promise<boolean>;
}

/**
 * The DAO for the "users" table: the instance to import and use.
 * Backed by PostgreSQL (see {@link PgUserDAO}).
 */
export const UserDAO: UserDAO = new PgUserDAO();

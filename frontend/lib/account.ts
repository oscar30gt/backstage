import { authentication, AuthUser } from "./authentication";
import { ApiError, UserProfile, users } from "./users";

/**
 * Where the current visitor stands:
 * - `anonymous`: not logged in.
 * - `incomplete`: logged in, but left before creating the profile (e.g. right after the
 *   first sign up screen, or after a first log in with Google). They must finish it.
 * - `complete`: logged in, with a profile.
 */
export type AccountState =
    | { status: "anonymous" }
    | { status: "incomplete"; user: AuthUser }
    | { status: "complete"; user: AuthUser; profile: UserProfile };

/**
 * Finds out the {@link AccountState} of the visitor.
 * Costs one request to the backend when logged in, none otherwise.
 *
 * @param user the logged user if already known (e.g. just after logging in),
 * so it isn't read again. Omit it to read it from the session.
 * @throws {ApiError} if the backend fails.
 */
export async function getAccountState(user?: AuthUser | null): Promise<AccountState> {
    const current = user === undefined ? await authentication.getCurrentUser() : user;
    if (!current) return { status: "anonymous" };

    try {
        const profile = await users.me();
        return profile
            ? { status: "complete", user: current, profile }
            : { status: "incomplete", user: current };
    } catch (e) {
        // The stored session is no longer valid (e.g. revoked): treat it as logged out
        if (e instanceof ApiError && e.status === 401) return { status: "anonymous" };
        throw e;
    }
}

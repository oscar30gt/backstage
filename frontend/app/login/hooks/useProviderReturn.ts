import { useEffect, useRef } from "react";
import { Authentication, AuthUser, Profiles, UserProfile } from "../../../lib/users";
import { errorMessage } from "../flow";

/** What to do once the page knows how it was opened. */
export interface ProviderReturnHandlers {
    /** Normal visit: not coming back from anywhere. */
    onVisit: () => void;
    /**
     * Came back logged in from Google, Spotify or a confirmation email.
     * `profile` is `null` when the account has none yet (`/me` gave 404).
     */
    onLoggedIn: (user: AuthUser, profile: UserProfile | null) => void;
    /** Coming back failed (e.g. the user cancelled), or the profile couldn't be checked. */
    onError: (message: string) => void;
}

/**
 * Decides how the login page starts. Coming back from Google, Spotify or a confirmation
 * email, it finishes the log in and asks `/me` for the profile, so the page opens on the
 * right screen straight away. A normal visit makes no request.
 *
 * @example
 * useProviderReturn({ onVisit: () => ..., onLoggedIn: (user, profile) => ..., onError: (message) => ... });
 */
export function useProviderReturn({ onVisit, onLoggedIn, onError }: ProviderReturnHandlers) {
    // Only once per page load, even if React runs the effect twice (Strict Mode)
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return;
        started.current = true;

        (async () => {
            try {
                const user = await Authentication.finishExternalLogIn();
                if (!user) return onVisit();
                onLoggedIn(user, await Profiles.me());
            } catch (e) {
                onError(errorMessage(e));
            }
        })();
        // No dependencies: it runs once, on load
    }, []);
}

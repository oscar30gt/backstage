import { useEffect, useRef } from "react";
import { authentication } from "../../../lib/authentication";
import { AccountState, getAccountState } from "../../../lib/account";
import { errorMessage } from "../flow";

/** What to do once it's known where the visitor stands. */
export interface ResumeAccountHandlers {
    /**
     * Called with the visitor's state. On a normal visit it's always `anonymous`, without
     * asking anything: the flow starts from the welcome screen.
     */
    onReady: (state: AccountState) => void;
    /** Coming back from Google, Spotify or an email link failed (e.g. the user cancelled). */
    onError: (message: string) => void;
}

/**
 * Decides the first screen when the page loads. Coming back from Google, Spotify or a
 * confirmation email, it finishes the log in and checks whether the profile exists, so the
 * page opens on the right screen straight away. Otherwise it starts from the welcome screen.
 *
 * @example
 * useResumeAccount({ onReady: (state) => ..., onError: (message) => ... });
 */
export function useResumeAccount({ onReady, onError }: ResumeAccountHandlers) {
    // Only once per page load, even if React runs the effect twice (Strict Mode)
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return;
        started.current = true;

        (async () => {
            try {
                const returning = await authentication.finishExternalLogIn();
                // Normal visit: nothing to check
                if (!returning) return onReady({ status: "anonymous" });
                onReady(await getAccountState(returning));
            } catch (e) {
                onError(errorMessage(e));
            }
        })();
        // No dependencies: it runs once, on load
    }, []);
}

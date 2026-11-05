import { useEffect, useState } from "react";
import { Account } from "../../../lib/account";
import { API } from "../../../lib/api/endpoints";

/**
 * - `empty`: nothing typed yet.
 * - `invalid`: not 3 to 30 lowercase letters, digits or underscores.
 * - `checking`: waiting for the backend.
 * - `available` / `taken`: what the backend said.
 * - `unknown`: the backend couldn't be reached. It's checked again when creating the profile.
 */
export type UsernameAvailability = "empty" | "invalid" | "checking" | "available" | "taken" | "unknown";

/** Wait after the last keystroke before asking, so typing doesn't send a request per letter. */
const CHECK_DELAY_MS = 400;

/**
 * Checks, while the user types, whether a username can be used. Invalid ones are caught
 * without asking the backend.
 *
 * @example
 * const availability = useUsernameAvailability(form.username);
 */
export function useUsernameAvailability(username: string): UsernameAvailability {
    const [availability, setAvailability] = useState<UsernameAvailability>("empty");

    useEffect(() => {
        if (!username) return setAvailability("empty");
        if (!Account.USERNAME_PATTERN.test(username)) return setAvailability("invalid");

        setAvailability("checking");
        // Answers for a username that has been edited since are ignored
        let stale = false;

        const timer = setTimeout(async () => {
            try {
                const available = (await API.checkUsername(username)).available;
                if (!stale) setAvailability(available ? "available" : "taken");
            } catch {
                if (!stale) setAvailability("unknown");
            }
        }, CHECK_DELAY_MS);

        return () => {
            stale = true;
            clearTimeout(timer);
        };
    }, [username]);

    return availability;
}

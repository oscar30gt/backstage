import { useContext } from "react";

import { type LoggedUser, LoggedUserContext } from "@/components/logged-user/LoggedUserProvider";
import { type AccountRes } from "@/lib/api/types";

// Hooks that read the logged in user, loaded once by `LoggedUserProvider` (in the root layout),
// so none of them makes a request. Values that can't be changed from here are returned alone;
// the rest come as `[value, set]`, where `set` saves to the backend and, once it answers, every
// hook shows the new value. A value is `undefined` while the account loads.

// ---- Helpers ----

/** The shared `LoggedUser`. Only inside a `LoggedUserProvider`. */
function useLoggedUserContext(): LoggedUser {
    const loggedUser = useContext(LoggedUserContext);
    if (!loggedUser) throw new Error("The logged user hooks must be used inside a LoggedUserProvider");
    return loggedUser;
}

// ---- Read only ----

/**
 * Hook that gives the whole account of the logged in user (profile, roles and settings).
 * Prefer the hooks below when only one value is needed.
 *
 * @returns the account, `undefined` while loading, `null` when logged out (or it couldn't be
 * loaded).
 *
 * @example
 * const me = useLoggedUser();
 */
export function useLoggedUser(): AccountRes | null | undefined {
    return useLoggedUserContext().account;
}

/**
 * Hook that tells whether someone is logged in.
 *
 * @returns `undefined` while the account loads.
 *
 * @example
 * const loggedIn = useIsLoggedIn();
 * if (loggedIn === false) router.push("/login");
 */
export function useIsLoggedIn(): boolean | undefined {
    const { account } = useLoggedUserContext();
    return account === undefined ? undefined : account !== null;
}

/**
 * Hook that gives the username of the logged in user. It can't be changed.
 *
 * @returns the username, `undefined` while loading, `null` when logged out.
 *
 * @example
 * const isOwn = useLoggedUsername() === profile.username;
 */
export function useLoggedUsername(): string | null | undefined {
    const { account } = useLoggedUserContext();
    return account && account.username;
}

/**
 * Hook that tells whether the logged in user is an admin.
 *
 * @returns `undefined` while the account loads, `false` when logged out.
 *
 * @example
 * const isAdmin = useIsAdmin();
 */
export function useIsAdmin(): boolean | undefined {
    const { account } = useLoggedUserContext();
    return account === undefined ? undefined : !!account?.isAdmin;
}

/**
 * Hook that tells whether the logged in user has an artist profile.
 *
 * @returns `undefined` while the account loads, `false` when logged out.
 *
 * @example
 * const isArtist = useIsArtist();
 */
export function useIsArtist(): boolean | undefined {
    const { account } = useLoggedUserContext();
    return account === undefined ? undefined : !!account?.isArtist;
}

// ---- Editable ----

/**
 * Hook that gives the display name of the logged in user, and how to change it.
 *
 * @returns `[name, setName]`: `name` is `undefined` without an account (loading or logged out);
 * see `setDisplayName` in `LoggedUser`.
 *
 * @example
 * const [name, setName] = useLoggedUserDisplayName();
 * await setName("Óscar");
 */
export function useLoggedUserDisplayName(): readonly [string | undefined, LoggedUser["setDisplayName"]] {
    const { account, setDisplayName } = useLoggedUserContext();
    return [account?.name, setDisplayName] as const;
}

/**
 * Hook that gives the profile picture of the logged in user, and how to change it.
 *
 * @returns `[avatarUrl, setAvatar]`: `avatarUrl` is `null` without picture, and `undefined`
 * without an account (loading or logged out); see `setAvatar` in `LoggedUser`.
 *
 * @example
 * const [avatarUrl, setAvatar] = useLoggedUserAvatar();
 * await setAvatar(pickedUrl);
 */
export function useLoggedUserAvatar(): readonly [string | null | undefined, LoggedUser["setAvatar"]] {
    const { account, setAvatar } = useLoggedUserContext();
    return [account ? account.avatarUrl : undefined, setAvatar] as const;
}

/**
 * Hook that gives the settings the frontend saved for the logged in user, and how to change them.
 *
 * @returns `[settings, editSettings]`: `settings` is `undefined` without an account (loading or
 * logged out); see `editSettings` in `LoggedUser`.
 *
 * @example
 * const [settings, editSettings] = useLoggedUserSettings();
 * await editSettings({ showLikedPosts: true });
 */
export function useLoggedUserSettings(): readonly [Record<string, unknown> | undefined, LoggedUser["editSettings"]] {
    const { account, editSettings } = useLoggedUserContext();
    return [account?.settings, editSettings] as const;
}

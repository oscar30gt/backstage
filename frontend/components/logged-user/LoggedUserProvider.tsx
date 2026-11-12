"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Account } from "@/lib/account";
import { API } from "@/lib/api/endpoints";
import { type AccountRes } from "@/lib/api/types";
import { Authentication } from "@/lib/supabase/authentication";
import { UserCache } from "@/lib/userCache";

// ---- Context ----

/**
 * The logged in user's account and how to change it, shared by `LoggedUserProvider`. Read it
 * through the hooks in `hooks/useLoggedUser`.
 */
export interface LoggedUser {

    /**
     * The account: `undefined` while loading, `null` when logged out (or it couldn't be loaded).
     */
    account: AccountRes | null | undefined;

    /**
     * Saves a new display name. Nothing is sent if it didn't change.
     *
     * @throws {Error} if there's no account.
     * @throws {ApiError} if the backend rejects it (see `API.editMyProfile`).
     */
    setDisplayName: (name: string) => Promise<void>;

    /**
     * Saves a new picture (a URL, possibly local), or removes it with `null`, see
     * `Account.setAvatar`. Nothing is sent if it didn't change.
     *
     * @throws {Error} if there's no account.
     * @throws {ImageError} if the file isn't a picture.
     * @throws {ApiError} if the backend rejects it.
     */
    setAvatar: (avatarUrl: string | null) => Promise<void>;

    /**
     * Saves only the settings given. Once the backend answers, every setting is replaced by the
     * ones it returns, unless a later change already answered.
     *
     * @throws {Error} if there's no account.
     * @throws {ApiError} if the backend rejects it (see `API.editMySettings`).
     */
    editSettings: (changes: Record<string, unknown>) => Promise<void>;
}

/** Shares the `LoggedUser`, see `LoggedUserProvider`. */
export const LoggedUserContext = createContext<LoggedUser | null>(null);

// ---- Provider ----

/**
 * Props for the `LoggedUserProvider` component.
 */
export interface LoggedUserProviderProps {

    /**
     * What can read the logged in user.
     */
    children: ReactNode;
}

/** Whether the page is part of logging in or signing up. */
const isLoginPage = (pathname: string) => pathname === "/login" || pathname.startsWith("/login/");

/**
 * Loads the logged in user's account once and shares it with every page, so moving between them
 * doesn't load it again. When the session's user changes (logging in or out, also from another
 * tab), it's dropped and loaded again. Used once, in the root layout.
 *
 * Login pages don't load it: `Account.current()` closes a session without profile, which is
 * what signing up has on purpose. It's loaded once the user leaves them.
 *
 * @example
 * <body><LoggedUserProvider>{children}</LoggedUserProvider></body>
 */
export function LoggedUserProvider({ children }: LoggedUserProviderProps) {

    const pathname = usePathname();
    const loginPage = isLoginPage(pathname);

    const [account, setAccount] = useState<AccountRes | null | undefined>(undefined);
    // Same value, for the setters to read the latest one, like a useState updater gets it
    const latest = useRef<AccountRes | null | undefined>(undefined);

    const store = useCallback((value: AccountRes | null | undefined) => {
        latest.current = value;
        setAccount(value);
    }, []);

    // Goes up each time the account is dropped, so an answer for the previous session is
    // ignored. Also a state, so a new session loads even if the account was already `undefined`
    const [session, setSession] = useState(0);
    const sessionRef = useRef(0);

    // Whether it's being loaded (not twice, e.g. when React runs the effect twice in Strict
    // Mode), and whether the last load failed (not logged out), so the next page tries again
    const loading = useRef(false);
    const failed = useRef(false);

    useEffect(() => {
        if (loginPage || loading.current || (account !== undefined && !failed.current)) return;
        loading.current = true;
        failed.current = false;

        Account.current()
            .catch((e) => {
                console.warn("Couldn't load your account:", e);
                if (session === sessionRef.current) failed.current = true;
                return null;
            })
            .then((loaded) => {
                if (session !== sessionRef.current) return;
                loading.current = false;
                store(loaded);
            });
    }, [loginPage, pathname, account, session, store]);

    // Id of the session's user, `undefined` until Supabase says it
    const userId = useRef<string | null | undefined>(undefined);

    useEffect(() => Authentication.onUserChange((user) => {
        const previous = userId.current;
        userId.current = user?.id ?? null;
        // The first call is the session the account is being loaded with
        if (previous === undefined || previous === userId.current) return;

        sessionRef.current++;
        setSession(sessionRef.current);
        loading.current = false;
        failed.current = false;
        store(user ? undefined : null);
    }), [store]);

    /** The account, for a change to it. */
    const current = useCallback(() => {
        const value = latest.current;
        if (value === undefined) throw new Error("The account is still loading");
        if (value === null) throw new Error("Nobody is logged in");
        return value;
    }, []);

    /** Keeps what the backend saved, unless the session changed since it was sent. */
    const save = useCallback((sentIn: number, changes: Partial<AccountRes>) => {
        if (sentIn !== sessionRef.current || !latest.current) return;
        store({ ...latest.current, ...changes });
    }, [store]);

    /** Keeps the new public profile for whoever shows it by username, see `UserCache`. */
    const share = useCallback((saved: AccountRes) => {
        UserCache.store({ username: saved.username, name: saved.name, avatarUrl: saved.avatarUrl });
    }, []);

    const setDisplayName = useCallback(async (name: string) => {
        const prev = current();
        if (name === prev.name) return;

        const sentIn = sessionRef.current;
        const { user } = await API.editMyProfile({ name });
        share(user);
        save(sentIn, user);
    }, [current, save, share]);

    const setAvatar = useCallback(async (avatarUrl: string | null) => {
        const prev = current();
        if (avatarUrl === prev.avatarUrl) return;

        const sentIn = sessionRef.current;
        const user = await Account.setAvatar(avatarUrl, prev.avatarUrl);
        share(user);
        save(sentIn, user);
    }, [current, save, share]);

    // Every settings answer has all of them: one older than the last one kept would undo it
    const settingsSent = useRef(0);
    const settingsKept = useRef(0);

    const editSettings = useCallback(async (changes: Record<string, unknown>) => {
        current();
        const id = ++settingsSent.current;
        const sentIn = sessionRef.current;

        const { settings } = await API.editMySettings(changes);
        if (id < settingsKept.current) return;
        settingsKept.current = id;
        save(sentIn, { settings });
    }, [current, save]);

    const value = useMemo<LoggedUser>(
        () => ({ account, setDisplayName, setAvatar, editSettings }),
        [account, setDisplayName, setAvatar, editSettings]
    );

    return <LoggedUserContext.Provider value={value}>{children}</LoggedUserContext.Provider>;
}

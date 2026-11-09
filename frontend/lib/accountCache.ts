import { Account } from "./account";
import { type AccountRes } from "./api/types";
import { Authentication } from "./supabase/authentication";

/**
 * The logged in user's account, loaded once and shared by every page (see `useProfile()`), so
 * moving between them doesn't load it again. When the session ends or another user logs in,
 * it's dropped, and loaded again for whoever is listening. Static only.
 *
 * Browser only.
 */
export class AccountCache {

    /** The account: `undefined` until loaded, `null` when logged out (or it couldn't be loaded). */
    private static account: AccountRes | null | undefined = undefined;

    /** Whether the last load failed (not logged out), so the next listener tries again. */
    private static failed = false;

    /** Whether it's being loaded. */
    private static loading = false;

    /** Goes up each time the account is dropped, so an answer for the previous session is ignored. */
    private static session = 0;

    /** Id of the session's user, `undefined` until Supabase says it. */
    private static userId: string | null | undefined = undefined;

    /** Whether the session is being watched. */
    private static watching = false;

    /** Called each time the account changes. */
    private static listeners = new Set<() => void>();

    private constructor() { }

    /** The account, see `account`. Same object until it changes, as `useSyncExternalStore` needs. */
    static get(): AccountRes | null | undefined {
        return AccountCache.account;
    }

    /**
     * Calls `listener` each time the account changes, and loads it if it isn't yet.
     * @returns a function that stops listening.
     */
    static subscribe(listener: () => void): () => void {
        AccountCache.listeners.add(listener);
        AccountCache.watch();
        AccountCache.load();
        return () => { AccountCache.listeners.delete(listener); };
    }

    /** Changes the account with what the backend saved, e.g. a new name or settings. Ignored without one. */
    static update(changes: Partial<AccountRes>) {
        if (AccountCache.account) AccountCache.store({ ...AccountCache.account, ...changes });
    }

    /** Sets the account and tells every listener. */
    private static store(account: AccountRes | null | undefined) {
        AccountCache.account = account;
        AccountCache.listeners.forEach((listener) => listener());
    }

    /** Loads the account, unless it's loaded or being loaded. */
    private static load() {
        if (AccountCache.loading || (AccountCache.account !== undefined && !AccountCache.failed)) return;
        AccountCache.loading = true;
        AccountCache.failed = false;

        const session = AccountCache.session;
        Account.current()
            .catch((e) => {
                console.warn("Couldn't load your account:", e);
                if (session === AccountCache.session) AccountCache.failed = true;
                return null;
            })
            .then((account) => {
                if (session !== AccountCache.session) return;
                AccountCache.loading = false;
                AccountCache.store(account);
            });
    }

    /** Drops the account when the session's user changes, once, for as long as the app is open. */
    private static watch() {
        if (AccountCache.watching) return;
        AccountCache.watching = true;

        Authentication.onUserChange((user) => {
            const previous = AccountCache.userId;
            AccountCache.userId = user?.id ?? null;
            // The first call is the session the account is being loaded with
            if (previous === undefined || previous === AccountCache.userId) return;

            AccountCache.session++;
            AccountCache.loading = false;
            AccountCache.failed = false;
            AccountCache.store(user ? undefined : null);
            if (user && AccountCache.listeners.size) AccountCache.load();
        });
    }
}

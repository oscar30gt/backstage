import { type ReactNode } from "react";

import { type AccountRes } from "@/lib/api/types";

/**
 * The logged in user's account and how to change it, shared by `SessionProvider`. Read it
 * through the hooks in `contexts/session-context/hooks`.
 */
export interface Session {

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

/**
 * Props for the `SessionProvider` component.
 */
export interface SessionProviderProps {

    /**
     * What can read the logged in user.
     */
    children: ReactNode;
}

"use client";

import { useCallback, useMemo, useRef, useState } from "react";

import { useLoggedUserSettings } from "@/contexts/session-context";

/**
 * Settings of the logged in user, as the frontend uses them. Each one is its own first level
 * key in the backend's JSON, so saving one never overwrites another.
 */
export interface Settings {

    /**
     * Whether others see the artists the user follows on its profile.
     */
    showFollowing: boolean;

    /**
     * Whether others see the posts the user likes on its profile.
     */
    showLikedPosts: boolean;
}

/** Used for the settings never saved, or saved with another type. */
export const DEFAULT_SETTINGS: Settings = {
    showFollowing: true,
    showLikedPosts: false,
};

/**
 * What `useSettings` gives.
 */
export interface SettingsStore {

    /**
     * Current settings: what the backend last answered, with the changes still being saved on top.
     */
    settings: Settings;

    /**
     * Saves only the settings given. They show in `settings` right away, and once the backend
     * answers, every setting is replaced by the ones it returns.
     *
     * @throws {ApiError} if the backend rejects it. The changes are undone then.
     */
    edit: (changes: Partial<Settings>) => Promise<void>;
}

/**
 * A change sent to the backend and not answered yet.
 */
interface PendingChange {

    /**
     * Order in which it was sent, starting at 1.
     */
    id: number;

    /**
     * The settings it changes.
     */
    changes: Partial<Settings>;
}

/** The known settings of what the backend stores: each one if it has the right type, its default if not. */
function readSettings(stored: Record<string, unknown>): Settings {

    const settings = { ...DEFAULT_SETTINGS };
    for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[]) {
        if (typeof stored[key] === typeof DEFAULT_SETTINGS[key]) settings[key] = stored[key] as never;
    }
    return settings;
}

/**
 * Hook that gives the settings of the logged in user. They come with the account (see
 * `useLoggedUserSettings`), so reading them makes no request of their own.
 *
 * @returns the settings and how to change them, `undefined` while the account loads (or
 * without one).
 *
 * @example
 * const store = useSettings();
 * if (store) <Toggle checked={store.settings.showLikedPosts} onChange={(on) => store.edit({ showLikedPosts: on })}>Liked Posts</Toggle>
 */
export function useSettings(): SettingsStore | undefined {

    const [saved, editSettings] = useLoggedUserSettings();

    // Changes sent and not answered yet, in the order sent. They're shown over the account's
    // right away, so dropping one (when it fails) shows again what the backend has
    const [pending, setPending] = useState<PendingChange[]>([]);

    // Identifies each pending change, to drop it once answered
    const sent = useRef(0);

    const edit = useCallback(async (changes: Partial<Settings>) => {
        const id = ++sent.current;
        setPending((prev) => [...prev, { id, changes }]);
        try {
            // Kept in the account, so they're up to date the next time they're opened
            await editSettings(changes);
        } finally {
            setPending((prev) => prev.filter((change) => change.id !== id));
        }
    }, [editSettings]);

    return useMemo<SettingsStore | undefined>(
        () => saved ? {
            settings: readSettings(Object.assign({}, saved, ...pending.map((change) => change.changes))),
            edit,
        } : undefined,
        [saved, pending, edit]
    );
}

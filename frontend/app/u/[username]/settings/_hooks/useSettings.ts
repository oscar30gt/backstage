"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { API } from "../../../../../lib/api/endpoints";
import { errorMessage } from "../../../../../lib/errors";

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
const DEFAULT_SETTINGS: Settings = {
    showFollowing: true,
    showLikedPosts: false,
};

/**
 * What the pages of the settings get from `useSettings`.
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

/** Settings given to the pages, see `useSettingsStore`. */
export const SettingsContext = createContext<SettingsStore | null>(null);

/**
 * Settings of the logged in user. Only inside the settings page, which loads them.
 *
 * @example
 * const { settings, edit } = useSettings();
 * <Toggle checked={settings.showLikedPosts} onChange={(on) => edit({ showLikedPosts: on })}>Liked Posts</Toggle>
 */
export function useSettings(): SettingsStore {

    const store = useContext(SettingsContext);
    if (!store) throw new Error("useSettings must be used inside the settings page");
    return store;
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
 * Loads the settings once, the first time `enabled` is true, and keeps them for `SettingsContext`.
 *
 * @param enabled whether the user can see them, e.g. once it's known to be its own settings.
 * @returns the store, `null` while loading or if it failed, and the error if it did.
 */
export function useSettingsStore(enabled: boolean) {

    // Everything the backend returned, also the keys this version doesn't know
    const [stored, setStored] = useState<Record<string, unknown> | null>(null);
    const [error, setError] = useState("");

    // Only once, even if React runs the effect twice (Strict Mode)
    const started = useRef(false);
    useEffect(() => {
        if (!enabled || started.current) return;
        started.current = true;

        API.getMySettings()
            .then((data) => setStored(data.settings))
            .catch((e) => setError(errorMessage(e)));
    }, [enabled]);

    // Changes sent and not answered yet, in the order sent. They're shown over `stored` right away,
    // so dropping one (when it fails) shows again what the backend has
    const [pending, setPending] = useState<PendingChange[]>([]);

    // Every answer has all the settings: one older than the last one shown would undo it
    const sent = useRef(0);
    const shown = useRef(0);

    const edit = useCallback(async (changes: Partial<Settings>) => {
        const id = ++sent.current;
        setPending((prev) => [...prev, { id, changes }]);
        try {
            const { settings } = await API.editMySettings(changes);
            if (id > shown.current) {
                shown.current = id;
                setStored(settings);
            }
        } finally {
            setPending((prev) => prev.filter((change) => change.id !== id));
        }
    }, []);

    const store = useMemo<SettingsStore | null>(
        () => stored && {
            settings: readSettings(Object.assign({}, stored, ...pending.map((change) => change.changes))),
            edit,
        },
        [stored, pending, edit]
    );

    return { store, error };
}

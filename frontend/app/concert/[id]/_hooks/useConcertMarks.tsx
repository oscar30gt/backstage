"use client";

import { AlertCircleIcon } from "@hugeicons/core-free-icons";
import { type ReactNode, useEffect, useState } from "react";

import { Notification } from "@/components/notification";
import { useProfile } from "@/hooks/useProfile";
import { API, ApiError } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/errors";

import { type Concert } from "./useConcert";

/**
 * Marks of a concert: how many marked it and, for the logged in user, their own mark.
 */
interface Marks {

    /**
     * How many want to go to it or, once it happened, have been to it.
     */
    total: number;

    /**
     * Average rating of those who have been, `null` if nobody rated it (or it hasn't happened).
     */
    avgRating: number | null;

    /**
     * Whether the logged in user wants to go or, once it happened, has been. Always `false` for guests.
     */
    marked: boolean;

    /**
     * Stars the logged in user gave it, `null` if they didn't (or haven't been).
     */
    rating: number | null;
}

/** Counts of the demo concert, which isn't on the backend. */
const DEMO_MARKS = { wannagos: 4_000_000, beens: 5, avgRating: 3.5 };

/** Clear message for the errors a mark can run into, the rest keep the backend's message. */
function markError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to mark concerts";
        if (e.status === 404) return "This concert no longer exists";
    }
    return errorMessage(e);
}

/** Runs a request that marks or unmarks, taking a 409 (the backend already had it so) as done. */
async function sendMark(request: Promise<void>) {
    await request.catch((e) => {
        if (!(e instanceof ApiError && e.status === 409)) throw e;
    });
}

/**
 * How many have been to a date and their average rating. Only one is asked for, in case it's
 * the artist (who also gets who they are).
 */
async function loadBeens(dateId: number) {
    const { total, avgRating } = await API.listBeens(dateId, { limit: 1 });
    return { total, avgRating };
}

/**
 * Loads the marks of a concert: the counts, and the user's own mark when logged in. A count or
 * mark that can't be loaded shows as none.
 */
async function loadMarks(concert: Concert, past: boolean, loggedIn: boolean): Promise<Marks> {

    if (concert.demo) return { total: past ? DEMO_MARKS.beens : DEMO_MARKS.wannagos, avgRating: past ? DEMO_MARKS.avgRating : null, marked: false, rating: null };

    const none = { marked: false, rating: null };
    const [counts, mine] = await Promise.all([
        (past ? loadBeens(concert.id) : API.listWannaGos(concert.id, { limit: 1 }).then(({ total }) => ({ total, avgRating: null })))
            .catch(() => ({ total: 0, avgRating: null })),
        !loggedIn ? none : (past
            ? API.checkBeen(concert.id).then(({ been, rating }) => ({ marked: been, rating }))
            : API.checkWannaGo(concert.id).then(({ wannago }) => ({ marked: wannago, rating: null })))
            .catch(() => none),
    ]);
    return { ...counts, ...mine };
}

/**
 * Hook that loads and changes the logged in user's mark on a concert: wanting to go before it
 * starts, having been (with an optional rating) after. Changes show at once and go back if the
 * backend fails; one is sent at a time. The demo concert only changes on screen.
 *
 * @param concert the concert.
 * @param past whether it already happened.
 * @returns
 * - `marks`: the counts and the user's own mark, `undefined` while loading.
 * - `loggedIn`: whether there's a session, to send guests to the login instead.
 * - `toggleWannaGo`: wants to go, or not anymore.
 * - `markBeen`: has been, with `1` to `5` stars or `0` for none.
 * - `unmarkBeen`: hasn't been, which removes the rating too.
 * - `dialog`: the error notification open now, to render in the page.
 *
 * @example
 * const { marks, toggleWannaGo } = useConcertMarks(concert, past);
 */
export function useConcertMarks(concert: Concert, past: boolean) {

    const [me] = useProfile();
    const loggedIn = me !== null && me !== undefined;
    const key = `${concert.id}/${past}/${me?.username ?? me}`;
    const [loaded, setLoaded] = useState<Marks & { key: string }>();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    // Once it's known whether there's a session
    useEffect(() => {
        if (me === undefined) return;
        let current = true;
        loadMarks(concert, past, me !== null).then((marks) => { if (current) setLoaded({ key, ...marks }); });
        return () => { current = false; };
    }, [concert, past, me, key]);

    const marks = loaded?.key === key ? loaded : undefined;

    /** Changes the marks shown, unless the concert changed meanwhile. */
    function patch(changes: Partial<Marks>) {
        setLoaded((current) => current?.key === key ? { ...current, ...changes } : current);
    }

    /**
     * Shows `changes` and sends `request`, going back if it fails. With `refresh`, the been count
     * and average are loaded again afterwards, as a rating changes the average.
     */
    async function change(changes: Partial<Marks>, request: () => Promise<void>, refresh = false) {
        if (!marks || busy) return;
        const before = marks;
        patch(changes);
        if (concert.demo) return;

        setBusy(true);
        try {
            await sendMark(request());
        } catch (e) {
            patch({ total: before.total, avgRating: before.avgRating, marked: before.marked, rating: before.rating });
            setError(markError(e));
            setBusy(false);
            return;
        }
        if (refresh) await loadBeens(concert.id).then(patch).catch(() => { });
        setBusy(false);
    }

    function toggleWannaGo() {
        if (!marks) return;
        const marked = !marks.marked;
        change(
            { marked, total: Math.max(0, marks.total + (marked ? 1 : -1)) },
            () => marked ? API.markWannaGo(concert.id) : API.unmarkWannaGo(concert.id),
        );
    }

    function markBeen(stars: number) {
        if (!marks) return;
        const rating = stars || null;
        change(
            { marked: true, rating, total: marks.total + 1 },
            () => API.markBeen(concert.id, { rating }),
            rating !== null,
        );
    }

    function unmarkBeen() {
        if (!marks) return;
        change(
            { marked: false, rating: null, total: Math.max(0, marks.total - 1) },
            () => API.unmarkBeen(concert.id),
            marks.rating !== null,
        );
    }

    const dialog: ReactNode = error && <Notification
        label={error}
        icon={AlertCircleIcon}
        destructive
        onClose={() => setError("")}
    />;

    return { marks, loggedIn, toggleWannaGo, markBeen, unmarkBeen, dialog };
}

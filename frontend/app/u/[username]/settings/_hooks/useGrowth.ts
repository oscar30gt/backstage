import { useEffect, useRef, useState } from "react";

import { type ChartPoint } from "@/components/chart";

/** A day, in milliseconds. */
const DAY = 86_400_000;

/**
 * A page of the timestamps of a list, as `useGrowth` asks for it.
 */
export interface TimestampPage<C> {

    /**
     * When each relation of the page started, as ISO dates (e.g. the `followedAt` of each follower).
     */
    timestamps: string[];

    /**
     * Cursor of the next page, `null` on the last one.
     */
    nextCursor: C | null;
}

/**
 * How a count grew, from the moments it went up by one: from zero the day before the first, a point
 * each day something happened with the count at the end of it, and a last one now with the total.
 * Only the current ones count: what was undone (e.g. an unfollow) leaves no trace.
 *
 * @param timestamps when each one happened, as ISO dates, in any order.
 * @returns the points of an `AreaChart`, empty without timestamps.
 */
export function growth(timestamps: string[], now = new Date()): ChartPoint[] {
    if (timestamps.length === 0) return [];
    const times = timestamps.map((t) => new Date(t).getTime()).sort((a, b) => a - b);

    // Start of each day (local time) with the count at its end: later ones overwrite earlier
    const days = new Map<number, number>();
    times.forEach((time, i) => days.set(new Date(time).setHours(0, 0, 0, 0), i + 1));

    const points = [...days].map(([day, count]) => ({ x: new Date(day), y: count }));
    points.unshift({ x: new Date(points[0].x.getTime() - DAY), y: 0 });
    if (points[points.length - 1].x.getTime() < new Date(now).setHours(0, 0, 0, 0)) points.push({ x: now, y: times.length });
    return points;
}

/**
 * Hook that loads every page of a list with timestamps, and turns them into how its count grew
 * (see `growth`). The pages are loaded one after the other, as big as the API gives them.
 *
 * @param key identifies the list: when it changes, it loads again.
 * @param fetchPage loads the page after `after`, or the first one without it.
 * @returns the points, `undefined` while loading, and whether it couldn't be loaded.
 *
 * @example
 * const { points, error } = useGrowth("followers", async (after) => {
 *     const page = await API.listMyFollowers({ after, limit: 100, includeTimestamps: true });
 *     return { timestamps: page.followers.flatMap((f) => f.followedAt ?? []), nextCursor: page.nextCursor };
 * });
 */
export function useGrowth<C = string>(key: string, fetchPage: (after?: C) => Promise<TimestampPage<C>>) {
    const [points, setPoints] = useState<ChartPoint[]>();
    const [error, setError] = useState(false);

    // The latest one, so a new function every render doesn't load the list again
    const fetchRef = useRef(fetchPage);
    useEffect(() => { fetchRef.current = fetchPage; });

    useEffect(() => {
        let current = true;
        setPoints(undefined);
        setError(false);

        (async () => {
            const timestamps: string[] = [];
            let after: C | undefined;
            do {
                const page = await fetchRef.current(after);
                timestamps.push(...page.timestamps);
                after = page.nextCursor ?? undefined;
            } while (after && current);
            if (current) setPoints(growth(timestamps));
        })().catch((e) => {
            console.warn(`Couldn't load ${key}:`, e);
            if (current) setError(true);
        });

        return () => { current = false; };
    }, [key]);

    return { points, error };
}

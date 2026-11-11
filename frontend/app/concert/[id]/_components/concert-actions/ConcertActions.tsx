"use client";

import "./concertActions.css";

import { SentIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Button, IconButton } from "@/components/buttons";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { Format } from "@/lib/format";
import { shareLink } from "@/lib/share";

import { RatingStars } from "../rating-stars/RatingStars";

/** Time, in milliseconds, the share button shows that the link was copied. */
const COPIED_MS = 1600;

/**
 * Props for the `ConcertActions` component.
 */
export interface ConcertActionsProps {

    /**
     * Title of the concert, for the share sheet.
     */
    title: string;

    /**
     * Whether the concert already happened: then it's "Been" instead of "Wanna Go!", and the
     * ratings instead of how many are going.
     */
    past: boolean;

    /**
     * Whether the user is going, or has been. `undefined` while loading, which disables the button.
     */
    marked: boolean | undefined;

    /**
     * How many are going, or have been. `undefined` while loading.
     */
    total: number | undefined;

    /**
     * Average rating of those who have been, `null` if nobody rated it.
     */
    avgRating: number | null;

    /**
     * Called by the main button.
     */
    onPress: () => void;
}

/**
 * Main buttons of a concert: going (or having been there) with a tick once marked, and sharing
 * its link. Under them, how many are going or, once it happened, its rating.
 *
 * @example
 * <ConcertActions title={concert.title} past={false} marked={false} total={120} avgRating={null} onPress={toggle} />
 */
export function ConcertActions({ title, past, marked, total, avgRating, onPress }: ConcertActionsProps) {

    const [copied, setCopied] = useState(false);

    /** Shares the page's link, showing it was copied when there's no share sheet. */
    async function share() {
        try {
            if (await shareLink(window.location.href, title) !== "copied") return;
            setCopied(true);
            setTimeout(() => setCopied(false), COPIED_MS);
        } catch (e) {
            console.error("Couldn't share the concert:", e);
        }
    }

    const reviews = total === 1 ? "(1 review)" : `(${Format.count(total ?? 0)} reviews)`;

    return (
        <section className="concert-actions">
            <div className="concert-actions-row">
                <Button
                    label={past ? "Been" : "Wanna Go!"}
                    icon={marked ? Tick02Icon : undefined}
                    size="medium"
                    className="concert-actions-main"
                    disabled={marked === undefined}
                    fill
                    onClick={onPress}
                />
                <IconButton icon={copied ? Tick02Icon : SentIcon} label={copied ? "Link copied" : "Share concert"} className="concert-actions-share" onClick={share} />
            </div>

            <div className="concert-actions-caption">
                {total === undefined
                    ? <Skeleton text="caption" width="5rem" />
                    : !past
                        ? <Typography variant="caption" className="concert-actions-count">{`${Format.count(total)} Going`}</Typography>
                        : avgRating === null
                            ? <Typography variant="caption" className="concert-actions-count">No reviews yet</Typography>
                            : <>
                                <RatingStars rating={avgRating} />
                                <Typography variant="caption" className="concert-actions-count">{reviews}</Typography>
                            </>}
            </div>
        </section>
    );
}

"use client";

import "./concertActions.css";

import { SentIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Icon } from "@/components/icon";
import { Format } from "@/lib/format";

/** Time, in milliseconds, the share button shows that the link was copied. */
const COPIED_MS = 1600;

/**
 * Props for the `ConcertActions` component.
 */
export interface ConcertActionsProps {

    /**
     * Whether the concert already happened: then it's "I Was There!" instead of "Wanna Go!".
     */
    past: boolean;

    /**
     * Whether the user is going, or was there.
     */
    active: boolean;

    /**
     * Stars the user gave, shown once they were there.
     */
    rating: number;

    /**
     * People going, or who went.
     */
    goingCount: number;

    /**
     * Called by the main button.
     */
    onPress: () => void;
}

/**
 * Main buttons of a concert: going (or having been there), and copying its link.
 *
 * @example
 * <ConcertActions past={false} active={wannaGo} rating={0} goingCount={120} onPress={toggle} />
 */
export function ConcertActions({ past, active, rating, goingCount, onPress }: ConcertActionsProps) {

    const [copied, setCopied] = useState(false);

    /** Copies the page's link, and shows it on the button for a moment. */
    function share() {
        navigator.clipboard?.writeText(window.location.href).catch(() => { });
        setCopied(true);
        setTimeout(() => setCopied(false), COPIED_MS);
    }

    const label = past
        ? (active ? `I Was There! (${rating}★)` : "I Was There!")
        : (active ? "Going!" : "Wanna Go!");

    return (
        <section className="concert-actions">
            <div className="concert-actions-row">
                <button type="button" className="concert-actions-main" data-active={active || undefined} onClick={onPress}>
                    {active && <Icon icon={Tick02Icon} />}
                    <span>{label}</span>
                </button>
                <button type="button" className="concert-actions-share" aria-label="Share concert" onClick={share}>
                    <Icon icon={copied ? Tick02Icon : SentIcon} />
                </button>
            </div>
            <span className="concert-actions-count">{`${Format.count(goingCount)} ${past ? "Attended" : "Going"}`}</span>
        </section>
    );
}

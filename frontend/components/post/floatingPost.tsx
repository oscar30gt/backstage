"use client";

import { CSSProperties, MouseEvent, ReactNode, RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useScrollLock } from "../../hooks/useScrollLock";
import { API } from "../../lib/api/endpoints";
import type { DateRes } from "../../lib/api/types";
import { Format } from "../../lib/format";
import { concertHref } from "../../lib/routes";
import { Button } from "../buttons/button";
import { Skeleton } from "../skeleton/skeleton";
import { Typography } from "../typography/typography";
import "./floatingPost.css";

// ---- Loading ----

/** Most dates a post has, so one page brings them all. */
const MAX_DATES = 100;

/**
 * Dates of a post, and the names of their venues.
 */
interface PostDates {

    /**
     * Its dates by start time, `undefined` while loading, `null` if they couldn't be loaded.
     */
    dates: DateRes[] | null | undefined;

    /**
     * Names of their venues by id, filled in once they're loaded.
     */
    venues: Record<number, string>;
}

/**
 * Loads the dates of a post in one request, then their venues (each one once).
 *
 * @example
 * const { dates, venues } = usePostDates(postId);
 */
function usePostDates(postId: number): PostDates {

    const [dates, setDates] = useState<DateRes[] | null>();
    const [venues, setVenues] = useState<Record<number, string>>({});

    useEffect(() => {
        let current = true;

        (async () => {
            const loaded: DateRes[] | null = await API.listPostDates(postId, { limit: MAX_DATES })
                .then((result) => result.dates)
                .catch(() => null);
            if (!current) return;
            setDates(loaded);
            if (!loaded) return;

            const venueIds = [...new Set(loaded.map((date) => date.venue).filter((venue) => venue !== null))];
            const results = await Promise.all(venueIds.map((id) => API.getVenue(id).catch(() => null)));
            if (!current) return;
            setVenues(Object.fromEntries(results
                .filter((result) => result !== null)
                .map(({ venue }) => [venue.id, venue.name])));
        })();

        return () => { current = false; };
    }, [postId]);

    return { dates, venues };
}

// ---- Date row ----

/**
 * Props of `FloatingPostDate`.
 */
interface FloatingPostDateProps {

    /**
     * The date shown.
     */
    date: DateRes;

    /**
     * Name of its venue, `undefined` while it isn't known.
     */
    venue: string | undefined;
}

/**
 * A date of the post: its day and venue, leading to its concert, and where to buy tickets if
 * there's anywhere. Past ones are dimmed.
 */
function FloatingPostDate({ date, venue }: FloatingPostDateProps) {

    const past = new Date(date.startTime).getTime() < Date.now();

    return <div className="floating-post-date" data-past={past || undefined}>
        <Link href={concertHref(date.id, date.post)}>
            <Typography variant="subtitle" bold>{Format.monthAndDay(date.startTime)}</Typography>
            <Typography variant="body">{date.venue === null ? "Venue to be announced" : venue ?? ""}</Typography>
        </Link>
        {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
    </div>;
}

/**
 * Placeholder of a date while they load: its day, venue and button.
 */
function FloatingPostDateSkeleton() {

    return <div className="floating-post-date">
        <div>
            <Skeleton text="subtitle" width="5.5rem" />
            <Skeleton text="body" width="8rem" />
        </div>
        <Skeleton button="small" width="6.5rem" />
    </div>;
}

// ---- Floating post ----

/** How the post moves out of the page and back. */
const MOVE = {
    open: { duration: 500, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
    close: { duration: 350, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
};

/** Shadow under the floating post, none while it's on the page. */
const SHADOW = { on: "drop-shadow(0 1.5rem 2.5rem #000c)", off: "drop-shadow(0 0 0 #0000)" };

/**
 * Transform that puts `element` where `target` is, both measured on screen. It scales from
 * the center, so the post grows or shrinks around itself.
 */
function placedOn(element: DOMRect, target: DOMRect) {
    const x = target.left + target.width / 2 - (element.left + element.width / 2);
    const y = target.top + target.height / 2 - (element.top + element.height / 2);
    return `translate(${x}px, ${y}px) scale(${target.width / element.width})`;
}

/**
 * Props of `FloatingPost`.
 */
export interface FloatingPostProps {

    /**
     * Id of the post, to load its dates.
     */
    postId: number;

    /**
     * Title of the post, the name of the dialog.
     */
    title: string;

    /**
     * How many dates it has, to save their space while they load.
     */
    datesCount: number;

    /**
     * The post on the page it floats out of, and back to when it closes. Hide it while it's open.
     */
    source: RefObject<HTMLElement | null>;

    /**
     * Width of `source`, so the floating post is just as big.
     */
    width: number;

    /**
     * The post as it floats, without anything to press.
     */
    children: ReactNode;

    /**
     * Called once it's back on the page: after Escape, or a press anywhere but on the dates. Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * A post lifted out of the page over a blurred one, with its dates under it, each leading to its
 * concert. The page behind can't be scrolled or used until it closes.
 *
 * Render it when it should open, and stop rendering it in `onClose`.
 *
 * @example
 * {floating && <FloatingPost postId={1} title="Tour" datesCount={3} source={ref} width={320} onClose={() => setFloating(false)}>
 *     <article className="backstage-post">...</article>
 * </FloatingPost>}
 */
export function FloatingPost({ postId, title, datesCount, source, width, children, onClose }: FloatingPostProps) {

    const dialog = useRef<HTMLDialogElement>(null);
    const floating = useRef<HTMLDivElement>(null);
    const headingId = useId();
    // Going back to the page: `onClose` is called once it's there
    const [closing, setClosing] = useState(false);
    const { dates, venues } = usePostDates(postId);

    useScrollLock();

    /** Moves the floating post from the page to where it floats, or back (`reverse`). */
    function move(reverse: boolean) {
        const element = floating.current;
        if (!element) return null;
        const timing = reverse ? MOVE.close : MOVE.open;

        // Closed while still opening: it goes back from where it ends up
        element.getAnimations().forEach((animation) => animation.cancel());

        // Without motion it only fades
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return element.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, direction: reverse ? "reverse" : "normal", fill: "both" });
        }

        const from = source.current?.getBoundingClientRect();
        const onPage = from ? placedOn(element.getBoundingClientRect(), from) : "none";
        const frames = [{ transform: onPage, filter: SHADOW.off }, { transform: "none", filter: SHADOW.on }];
        return element.animate(reverse ? frames.reverse() : frames, { ...timing, fill: "both" });
    }

    // The native modal dialog blocks the page behind it and keeps the focus inside. It focuses
    // the first date on its own, so the focus is moved to the dialog: no date shows as focused
    // until the user tabs to it. Measured before painting, so the post doesn't flash where it floats
    useLayoutEffect(() => {
        if (!dialog.current || dialog.current.open) return;
        dialog.current.showModal();
        dialog.current.focus();
        move(false);
    }, []);

    function close() {
        if (closing) return;
        setClosing(true);
        const animation = move(true);
        if (!animation) onClose();
        else animation.finished.then(onClose, () => { /* Gone before it ended */ });
    }

    /** Any press but on the dates closes it: on the post itself too, as the space around it is small. */
    function onClick(e: MouseEvent<HTMLElement>) {
        if (!(e.target as HTMLElement).closest(".floating-post-dates")) close();
    }

    return <dialog
        ref={dialog}
        className="backstage-floating-post"
        aria-label={title}
        data-closing={closing || undefined}
        // Lets it take the focus when it opens, without being reachable with Tab
        tabIndex={-1}
        // Escape takes it back to the page too, instead of hiding it at once
        onCancel={(e) => {
            e.preventDefault();
            close();
        }}
        onClick={onClick}
    >
        <div className="floating-post-column" style={{ "--floating-post-width": `${width}px` } as CSSProperties}>
            <div ref={floating} className="floating-post-ticket">
                {children}
            </div>

            <section className="floating-post-dates" aria-labelledby={headingId} aria-busy={dates === undefined || undefined}>
                <Typography variant="title" bold id={headingId}>All Dates</Typography>
                {dates === null
                    ? <Typography variant="caption">Couldn't load the dates.</Typography>
                    : dates === undefined
                        ? Array.from({ length: datesCount }, (_, i) => <FloatingPostDateSkeleton key={i} />)
                        : dates.map((date) => <FloatingPostDate
                            key={date.id}
                            date={date}
                            venue={date.venue === null ? undefined : venues[date.venue]}
                        />)}
            </section>
        </div>
    </dialog>;
}

"use client";

import { Calendar03Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useUserNames } from "@/hooks/useUserNames";
import { type DateRes, type PostRes, type SearchResult, type UserRes } from "@/lib/api/types";
import { Format } from "@/lib/format";
import { PostCache } from "@/lib/postCache";
import { VenueCache } from "@/lib/venueCache";

// ---- Row ----

/**
 * Props for the `ResultRow` component.
 */
interface ResultRowProps {

    /**
     * Where it leads. Without it, it isn't a link.
     */
    href?: string;

    /**
     * Picture at its start.
     */
    picture: ReactNode;

    /**
     * Bold text.
     */
    title: string;

    /**
     * Dimmed text after the title, e.g. `"Artist"`. Empty for none.
     */
    detail: string;

    /**
     * Called when it's pressed, e.g. to close the search.
     */
    onOpen: () => void;
}

/** A row of the results: a picture, its title and, dimmed after it, what it is. */
function ResultRow({ href, picture, title, detail, onOpen }: ResultRowProps) {

    const content = <>
        <span className="search-result-picture">{picture}</span>
        <span className="search-result-text">
            <Typography variant="label" as="span" className="search-result-title">{title}</Typography>
            {detail && <Typography variant="label" as="span" className="search-result-detail">{` · ${detail}`}</Typography>}
        </span>
    </>;

    if (!href) return <div className="search-result">{content}</div>;
    return <Link className="search-result" href={href} onClick={onOpen}>{content}</Link>;
}

// ---- Kinds of results ----

/** A user, or an artist: their picture and name, leading to their profile. */
function UserResult({ user, artist, onOpen }: { user: UserRes; artist: boolean; onOpen: () => void }) {
    return <ResultRow
        href={`/u/${user.username}`}
        picture={<Avatar user={user} />}
        title={user.name}
        detail={artist ? "Artist" : `@${user.username}`}
        onOpen={onOpen}
    />;
}

/** A post: its banner (or color), title and artists, leading to its first date. */
function PostResult({ post, onOpen }: { post: PostRes; onOpen: () => void }) {

    const names = useUserNames([post.owner, ...post.mentions.filter((username) => username !== post.owner)]);
    const style = { "--search-result-theme": post.themeColor } as CSSProperties;
    // `alt` is empty: the title next to it already says what it is
    const banner = <span className="search-result-banner" style={style}>
        {post.bannerUrl && <img src={post.bannerUrl} alt="" loading="lazy" />}
    </span>;

    return <ResultRow
        href={post.dates.length > 0 ? `/concert/${post.dates[0]}?postId=${post.id}` : undefined}
        picture={banner}
        title={post.title}
        detail={Format.names(names)}
        onOpen={onOpen}
    />;
}

/** A date: the title of its post, its day and its venue, leading to its concert. */
function DateResult({ date, onOpen }: { date: DateRes; onOpen: () => void }) {

    // Of its post and venue, which come as ids, `undefined` while they load
    const [title, setTitle] = useState<string>();
    const [venue, setVenue] = useState<string | null>();

    useEffect(() => {
        let current = true;
        PostCache.load(date.post).then((post) => { if (current) setTitle(post?.title ?? "Concert"); });
        if (date.venue === null) setVenue(null);
        else VenueCache.load(date.venue).then((loaded) => { if (current) setVenue(loaded?.name ?? null); });
        return () => { current = false; };
    }, [date.post, date.venue]);

    const day = Format.day(date.startTime);
    return <ResultRow
        href={`/concert/${date.id}?postId=${date.post}`}
        picture={<span className="search-result-icon"><Icon icon={Calendar03Icon} /></span>}
        title={title ?? day}
        detail={title === undefined ? "" : venue ? `${day} · ${venue}` : day}
        onOpen={onOpen}
    />;
}

// ---- Result ----

/**
 * Props for the `SearchResultRow` component.
 */
export interface SearchResultRowProps {

    /**
     * The result shown.
     */
    result: SearchResult;

    /**
     * Called when it's opened, before leaving the page.
     */
    onOpen: () => void;
}

/**
 * A result of the feed's search, as a row leading to it: a user or artist (`"Drake · Artist"`),
 * a post (`"UTOPIA · Travis Scott"`), or a date (`"UTOPIA · August 21 · WiZink Center"`).
 *
 * @example
 * {results.map((result) => <SearchResultRow key={...} result={result} onOpen={close} />)}
 */
export function SearchResultRow({ result, onOpen }: SearchResultRowProps) {
    switch (result.type) {
        case "user":
        case "artist":
            return <UserResult user={result.user} artist={result.type === "artist"} onOpen={onOpen} />;
        case "post":
            return <PostResult post={result.post} onOpen={onOpen} />;
        case "date":
            return <DateResult date={result.date} onOpen={onOpen} />;
    }
}

/**
 * Placeholder of a `SearchResultRow` while the results load.
 *
 * @example
 * {loading && <SearchResultSkeleton />}
 */
export function SearchResultSkeleton() {
    return (
        <div className="search-result" aria-hidden="true">
            <Skeleton radius="full" className="search-result-picture" />
            <Skeleton text="label" width="12rem" />
        </div>
    );
}

/**
 * The key of a result in its list, unique among every kind.
 */
export function resultKey(result: SearchResult) {
    switch (result.type) {
        case "user":
        case "artist":
            return `user:${result.user.username}`;
        case "post":
            return `post:${result.post.id}`;
        case "date":
            return `date:${result.date.id}`;
    }
}

"use client";

import "./feedSearch.css";

import { Typography } from "@/components/typography";
import { useNearEnd } from "@/hooks/useNearEnd";
import { useScrollLock } from "@/hooks/useScrollLock";

import { useFeedSearch } from "../../_hooks/useFeedSearch";
import { resultKey, SearchResultRow, SearchResultSkeleton } from "./SearchResultRow";

/** Rows that stand in for the results while they load. */
const SKELETONS = 4;

/**
 * Props for the `FeedSearch` component.
 */
export interface FeedSearchProps {

    /**
     * What's typed in the search field, which stays in the page's header, over this.
     */
    text: string;

    /**
     * Called when a result is opened, to close the search.
     */
    onClose: () => void;
}

/**
 * Results of the feed's search, over the blurred feed, under the search field: users, artists,
 * posts and the upcoming dates near the place the text is, if it's one (see `useFeedSearch`).
 * More load on scrolling down. It never changes the feed:
 * stop rendering it to close it, which forgets the search.
 *
 * @example
 * {searching && <FeedSearch text={text} onClose={closeSearch} />}
 */
export function FeedSearch({ text, onClose }: FeedSearchProps) {

    const search = useFeedSearch(text);
    const { items, nextCursor, loadingMore, error, loadMore } = search;
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, items.length]);

    useScrollLock();

    /** What's shown under the field. */
    function content() {
        if (!text.trim()) return <Typography variant="caption" align="center" className="feed-search-status">
            Search artists, users, posts, or a place to find its concerts.
        </Typography>;
        if (search.loading && items.length === 0) return <div aria-busy="true" aria-label="Searching">
            {Array.from({ length: SKELETONS }, (_, index) => <SearchResultSkeleton key={index} />)}
        </div>;
        if (error && items.length === 0) return <Typography variant="caption" align="center" className="feed-search-status">
            Couldn&apos;t search, try again.
        </Typography>;
        if (items.length === 0) return <Typography variant="caption" align="center" className="feed-search-status">
            {`No results for “${search.query}”.`}
        </Typography>;

        return <>
            <ul className="feed-search-results" aria-label="Search results" aria-busy={search.loading || undefined}>
                {items.map((result) => <li key={resultKey(result)}>
                    <SearchResultRow result={result} onOpen={onClose} />
                </li>)}
            </ul>
            {loadingMore && <SearchResultSkeleton />}
            {nextCursor !== null && <div ref={end} aria-hidden="true" />}
        </>;
    }

    return (
        <div id="feed-search">
            {content()}
        </div>
    );
}

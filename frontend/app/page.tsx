"use client";

import "./page.css";

import { Cancel01Icon, ListFilterIcon, Search01Icon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Post, postData, PostSkeletons } from "@/components/post";
import { Typography } from "@/components/typography";
import { useLoggedUser } from "@/hooks/useLoggedUser";
import { type UserRes } from "@/lib/api/types";

import { FeedFilters } from "./_components/feed-filters/FeedFilters";
import { FeedSearch } from "./_components/feed-search/FeedSearch";
import { useFeedPosts } from "./_hooks/useFeedPosts";
import { type FeedFilters as Filters, isFiltering, loadFilters, saveFilters, toPostsQuery } from "./_utils/feedFilters";

// ---- User avatar ----

/**
 * Props for the `UserProfileAvatar` component.
 */
export interface UserProfileAvatarProps {

    /**
     * Profile of the logged in user, `null` when logged out, or `undefined` while loading.
     */
    profile: UserRes | null | undefined;
}

/**
 * Avatar placed on top of the home page, which is a link to the user's profile,
 * or to the login page when not logged in.
 */
function UserProfileAvatar({ profile }: UserProfileAvatarProps) {

    // While loading it isn't a link yet, so nobody lands on login by mistake
    if (profile === undefined) return <Avatar user={undefined} />;

    // Not logged in
    if (profile === null) return <Link href="/login" aria-label="Log in">
        <Avatar user={null} />
    </Link>;

    // Logged in
    return (
        <Link href={`/u/${profile.username}`} aria-label="Go to profile">
            <Avatar user={profile} />
        </Link>
    );
}

// ---- Page ----

/** Posts that stand in for the feed while it loads, enough to fill the screen. */
const FEED_SKELETONS = 6;

export default function Page() {

    const profile = useLoggedUser();
    // Read from the tab once on the device, `null` until then
    const [filters, setFilters] = useState<Filters | null>(null);
    const filtering = filters !== null && isFiltering(filters);
    const posts = useFeedPosts(filters && toPostsQuery(filters));
    // Posts deleted from here, hidden without loading the feed again
    const [deleted, setDeleted] = useState<number[]>([]);
    const shown = posts?.filter((post) => !deleted.includes(post.id));
    const [editingFilters, setEditingFilters] = useState(false);

    // The search is over the feed while the field is focused or has text, and forgotten once closed
    const [searching, setSearching] = useState(false);
    const [searchText, setSearchText] = useState("");
    const searchField = useRef<HTMLInputElement>(null);

    // The filters applied last in this tab, e.g. before visiting a concert
    useEffect(() => setFilters(loadFilters()), []);

    function applyFilters(next: Filters) {
        setFilters(next);
        saveFilters(next);
    }

    function closeSearch() {
        setSearching(false);
        setSearchText("");
        searchField.current?.blur();
    }

    function onSearchKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (e.key === "Escape") closeSearch();
        // Searched as it's typed: Enter only hides the keyboard
        if (e.key === "Enter") e.currentTarget.blur();
    }

    /** What's shown under the header. */
    function content() {
        if (shown === undefined) return <section id="posts" aria-busy="true" aria-label="Loading posts">
            <PostSkeletons count={FEED_SKELETONS} />
        </section>;
        if (shown === null) return <Typography variant="caption" align="center" className="feed-status">Couldn't load the posts.</Typography>;
        if (shown.length === 0) return <Typography variant="caption" align="center" className="feed-status">
            {filtering ? "No posts match these filters." : "No posts yet."}
        </Typography>;

        return (
            <section id="posts">
                {shown.map((post) => <Post
                    key={post.id}
                    post={postData(post)}
                    menu={{
                        owner: post.owner,
                        viewer: profile?.username === post.owner ? "owner" : profile ? "user" : "guest",
                        onDeleted: () => setDeleted((ids) => [...ids, post.id]),
                    }}
                />)}
            </section>
        );
    }

    return (
        <div id="feed-page">

            <header data-searching={searching || undefined}>
                <div className="top" inert={searching}>
                    <div className="top-content">
                        <Typography variant="headline" bold>{filtering ? "Search Results" : "For You"}</Typography>
                        <UserProfileAvatar profile={profile} />
                    </div>
                </div>
                <div className="bottom">
                    {/* Not a label: pressing the close button inside would focus the field, opening it again */}
                    <div className="search-field">
                        <input
                            ref={searchField}
                            type="search"
                            enterKeyHint="search"
                            // Names and places, not words: no corrections or suggestions
                            spellCheck={false}
                            autoCorrect="off"
                            autoCapitalize="off"
                            autoComplete="off"
                            placeholder="Shows in Spain, Pop..."
                            aria-label="Search artists, posts and places"
                            value={searchText}
                            onChange={(e) => setSearchText(e.target.value)}
                            onFocus={() => setSearching(true)}
                            onKeyDown={onSearchKeyDown}
                        />
                        <Icon icon={Search01Icon} />
                        {searching && <button
                            type="button"
                            className="search-close"
                            aria-label="Close search"
                            title="Close search"
                            // The field keeps the focus until it's closed, so it isn't blurred and focused again
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={closeSearch}
                        >
                            <Icon icon={Cancel01Icon} />
                        </button>}
                    </div>
                    {/* Slides away while searching, the field takes its room */}
                    <button
                        type="button"
                        className="filter-button"
                        aria-label={filtering ? "Filters, some applied" : "Filters"}
                        title="Filters"
                        data-active={filtering || undefined}
                        aria-haspopup="dialog"
                        disabled={filters === null}
                        inert={searching}
                        onClick={() => setEditingFilters(true)}
                    >
                        <Icon icon={ListFilterIcon} />
                    </button>
                </div>
            </header>

            {searching && <FeedSearch text={searchText} onClose={closeSearch} />}

            <main inert={searching}>
                {content()}
            </main>

            {editingFilters && filters && <FeedFilters filters={filters} onApply={applyFilters} onClose={() => setEditingFilters(false)} />}
        </div>
    );
}

"use client";

import "./postEngagementSettings.css";

import { useState } from "react";

import { AreaChart, AreaChartSkeleton } from "@/components/chart";
import { Collapsible } from "@/components/collapsible";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useLoggedUsername } from "@/contexts/session-context";
import { useNearEnd } from "@/hooks/useNearEnd";
import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type PostRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

import { useGrowth } from "../../_hooks/useGrowth";

/** Users asked for at once: as many as the API gives. */
const PAGE_SIZE = 100;

/** Posts that stand in for the list while it loads. */
const SKELETONS = 4;

/** `count` followed by the word for one or many of it, e.g. `"1 like"`, `"1.2K likes"`. */
const counted = (count: number, one: string, many: string) => `${Format.count(count)} ${count === 1 ? one : many}`;

/** Height of each chart of a post, in pixels. */
const CHART_HEIGHT = 140;

/**
 * Props for the `EngagementChart` component.
 */
interface EngagementChartProps {

    /**
     * What it shows, e.g. `"Likes over time"`.
     */
    title: string;

    /**
     * Color of its line, any CSS color.
     */
    color: string;

    /**
     * What `useGrowth` gives for it.
     */
    growth: ReturnType<typeof useGrowth>;

    /**
     * Shown when there's nothing to chart, e.g. `"No likes yet."`.
     */
    empty: string;
}

/**
 * A chart of a post under its title, or what's shown instead while it loads, fails or has nothing.
 */
function EngagementChart({ title, color, growth: { points, error }, empty }: EngagementChartProps) {

    function chart() {
        if (error) return <Typography variant="caption">Couldn't load it.</Typography>;
        if (!points) return <AreaChartSkeleton height={CHART_HEIGHT} />;
        if (points.length === 0) return <Typography variant="caption">{empty}</Typography>;
        return <AreaChart label={title} points={points} height={CHART_HEIGHT} color={color} />;
    }

    return (
        <div className="post-engagement-chart" aria-busy={(!points && !error) || undefined}>
            <Typography variant="label" bold>{title}</Typography>
            {chart()}
        </div>
    );
}

/**
 * Props for the `PostCharts` component.
 */
interface PostChartsProps {

    /**
     * Id of the post.
     */
    postId: number;
}

/**
 * How the likes and the comments (those that reply to none, as its count) of a post grew. It walks
 * every page of both with their dates, so it only counts the current ones. Only rendered while its
 * post is open.
 */
function PostCharts({ postId }: PostChartsProps) {

    const likes = useGrowth(`likes:${postId}`, async (after) => {
        const page = await API.getLikes(postId, { after, limit: PAGE_SIZE, includeTimestamps: true });
        // Only the artist of the post gets who likes it: for anyone else there's nothing to chart
        if (!("likes" in page)) return { timestamps: [], nextCursor: null };
        return { timestamps: page.likes.flatMap((l) => l.likedAt ?? []), nextCursor: page.nextCursor };
    });
    const comments = useGrowth<number>(`comments:${postId}`, async (after) => {
        const page = await API.listPostComments(postId, { after, limit: PAGE_SIZE });
        return { timestamps: page.comments.map((c) => c.creationDate), nextCursor: page.nextCursor };
    });

    return <>
        <EngagementChart title="Likes over time" color="var(--backstage-color-error)" growth={likes} empty="No likes yet." />
        <EngagementChart title="Comments over time" color="var(--backstage-color-info)" growth={comments} empty="No comments yet." />
    </>;
}

/**
 * Placeholder of a post while the list loads: its title and counts.
 */
function PostSkeleton() {

    return (
        <div className="post-engagement-skeleton">
            <Skeleton text="subtitle" width="55%" />
            <Skeleton text="caption" width="25%" />
        </div>
    );
}

/**
 * Post Engagement page of the settings, for artists: their posts, newest first, with how many
 * likes and comments each has. Opening one shows how its likes and comments grew. More posts load as it's
 * scrolled to the end.
 */
export function PostEngagementSettings() {

    const me = useLoggedUsername();
    const [open, setOpen] = useState<number | null>(null);

    // The posts of an artist include those that mention it: only its own are kept
    const { items: posts, loading, nextCursor, error, loadMore } = usePagedList<PostRes, number>(
        me ? `engagement:${me}` : null,
        async (after) => {
            const page = await API.listPosts({ artists: [me!], after });
            return { items: page.posts.filter((post) => post.owner === me), nextCursor: page.nextCursor };
        },
        "Couldn't load your posts",
    );
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, posts.length]);

    /** The list, or what's shown instead. */
    function content() {
        if (loading) return <div aria-busy="true" aria-label="Loading your posts">
            {Array.from({ length: SKELETONS }, (_, i) => <PostSkeleton key={i} />)}
        </div>;
        if (error && posts.length === 0) return <Typography variant="caption" className="post-engagement-status">Couldn't load your posts.</Typography>;
        if (posts.length === 0) return <Typography variant="caption" className="post-engagement-status">No posts yet. Their engagement will show here.</Typography>;

        return (
            <div className="post-engagement-list">
                {posts.map((post) => <Collapsible
                    key={post.id}
                    title={post.title}
                    summary={`${counted(post.likes, "like", "likes")} · ${counted(post.comments, "comment", "comments")}`}
                    open={open === post.id}
                    onToggle={() => setOpen(open === post.id ? null : post.id)}
                >
                    <div className="post-engagement-details">
                        <Typography variant="caption">{`Posted on ${Format.fullDate(post.creationDate)}`}</Typography>
                        {open === post.id && <PostCharts postId={post.id} />}
                    </div>
                </Collapsible>)}
                {nextCursor && !error && <>
                    <div ref={end} aria-hidden="true" />
                    <PostSkeleton />
                </>}
                {error && <Typography variant="caption" className="post-engagement-status">Couldn't load more posts.</Typography>}
            </div>
        );
    }

    return (
        <div className="settings-page post-engagement">
            {content()}
        </div>
    );
}

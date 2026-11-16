import { MessageFavourite01Icon } from "@hugeicons/core-free-icons";

import { AreaChart, AreaChartSkeleton } from "@/components/chart";
import { NavigationLink } from "@/components/navigation";
import { Typography } from "@/components/typography";
import { API } from "@/lib/api/endpoints";

import { useGrowth } from "../_hooks/useGrowth";

/** Followers asked for at once: as many as the API gives. */
const PAGE_SIZE = 100;

/**
 * Metrics section of the settings, for artists: how their followers grew, and a link to the
 * engagement of their posts.
 *
 * The chart walks every page of the artist's followers with their follow dates, so it only counts
 * the current ones: unfollows leave no trace.
 */
export function MetricsSettings() {

    const { points, error } = useGrowth("followers", async (after) => {
        const page = await API.listMyFollowers({ after, limit: PAGE_SIZE, includeTimestamps: true });
        return { timestamps: page.followers.flatMap((f) => f.followedAt ?? []), nextCursor: page.nextCursor };
    });

    /** The chart, or what's shown instead. */
    function chart() {
        if (error) return <Typography variant="caption">Couldn't load your followers.</Typography>;
        if (!points) return <AreaChartSkeleton />;
        if (points.length === 0) return <Typography variant="caption">No followers yet. They'll show here as they come.</Typography>;
        return <AreaChart label="Followers over time" points={points} />;
    }

    return (
        <div className="settings-page">
            <section aria-busy={(!points && !error) || undefined}>
                <Typography variant="subtitle">Followers over time</Typography>
                {chart()}
            </section>

            <div className="settings-list">
                <NavigationLink to="post-engagement" icon={MessageFavourite01Icon}>Post Engagement</NavigationLink>
            </div>
        </div>
    );
}

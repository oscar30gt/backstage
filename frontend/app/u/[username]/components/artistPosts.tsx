'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TicketPost } from "../../../../components/post/ticketPost";
import { TourPreviewModal, type TourConcertDate } from "../../../../components/post/tourPreviewModal";
import { Typography } from "../../../../components/typography";
import { API } from "../../../../lib/api/endpoints";
import type { PostRes, VenueRes } from "../../../../lib/api/types";
import { formatDate } from "../dates";

interface ArtistPostsProps {

    /** Posts to show, `undefined` while loading. */
    posts: PostRes[] | undefined;

    /** Name of the artist, shown on the tickets. */
    artistName: string;

    /** Venues already loaded (e.g. by `useUpcomingDates`), so they aren't asked for again. */
    venues?: Record<number, VenueRes>;
}

/**
 * Posts of an artist as tickets. Opening one goes to its concert, or for a tour shows
 * all its dates to pick one.
 *
 * @example
 * <ArtistPosts posts={posts} artistName={profile.name} />
 */
export function ArtistPosts({ posts, artistName, venues = {} }: ArtistPostsProps) {
    const router = useRouter();
    const [tourPost, setTourPost] = useState<PostRes | null>(null);
    const [tourDates, setTourDates] = useState<TourConcertDate[]>([]);

    /** Goes to the post's concert, or shows its dates if it has more than one. */
    async function open(post: PostRes) {
        try {
            const { dates } = await API.listPostDates(post.id, { limit: 50 });
            if (dates.length === 0) return;
            if (dates.length === 1) {
                router.push(`/concert/${dates[0].id}?postId=${post.id}`);
                return;
            }

            const known = { ...venues };
            const missing = [...new Set(dates.map(date => date.venue)
                .filter((venue): venue is number => venue !== null && !known[venue]))];
            await Promise.all(missing.map(async id => {
                // A venue that can't be loaded is shown as to be announced
                const result = await API.getVenue(id).catch(() => null);
                if (result) known[result.venue.id] = result.venue;
            }));

            setTourDates(dates.map(date => ({
                id: date.id,
                dateLabel: formatDate(date.startTime),
                venueName: (date.venue !== null && known[date.venue]?.name) || "Venue TBA",
                ticketsUrl: date.ticketsUrl ?? undefined,
            })));
            setTourPost(post);
        } catch (error) {
            console.warn("Couldn't open the post's dates:", error);
        }
    }

    if (!posts) return <Typography variant="caption" className="section-status">Loading announcements...</Typography>;
    if (posts.length === 0) return <Typography variant="caption" className="section-status">No announcements yet.</Typography>;

    return <div className="artist-posts">
        {posts.map(post => <TicketPost
            key={post.id}
            id={post.id}
            title={post.title}
            owner={post.owner}
            artistName={artistName}
            bannerPic={post.bannerUrl ?? undefined}
            themeColor={post.themeColor}
            genre={post.genre ?? undefined}
            ageRating={post.ageRating ?? undefined}
            commentsEnabled={post.commentsEnabled}
            datesCount={post.dates}
            commentsCount={post.comments}
            likesCount={post.likes}
            initialLiked={post.liked}
            onSelect={() => open(post)}
        />)}

        {tourPost && <TourPreviewModal
            post={{
                id: tourPost.id,
                title: tourPost.title,
                owner: tourPost.owner,
                artistName,
                bannerPic: tourPost.bannerUrl ?? undefined,
                themeColor: tourPost.themeColor,
                genre: tourPost.genre ?? undefined,
                ageRating: tourPost.ageRating ?? undefined,
                commentsEnabled: tourPost.commentsEnabled,
                datesCount: tourPost.dates,
                commentsCount: tourPost.comments,
                likesCount: tourPost.likes,
                initialLiked: tourPost.liked,
            }}
            dates={tourDates}
            onClose={() => setTourPost(null)}
            onSelectConcert={concertId => {
                setTourPost(null);
                router.push(`/concert/${concertId}?postId=${tourPost.id}`);
            }}
        />}
    </div>;
}

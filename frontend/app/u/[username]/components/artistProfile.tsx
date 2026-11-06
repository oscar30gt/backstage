"use client";

import { useEffect, useState, CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { StarIcon } from "@hugeicons/core-free-icons";
import { Avatar } from "../../../../components/avatar";
import { Button } from "../../../../components/buttons/button";
import { FormError } from "../../../../components/forms/formError";
import { HeaderToggle } from "../../../../components/layout/header/headerToggle";
import { Header } from "../../../../components/layout/header/header";
import { TicketPost } from "../../../../components/post/ticketPost";
import { TourPreviewModal, type TourConcertDate } from "../../../../components/post/tourPreviewModal";
import { Typography } from "../../../../components/typography";
import { API } from "../../../../lib/api/endpoints";
import type { ArtistRes, DateRes, PostRes, UserRes, VenueRes } from "../../../../lib/api/types";
import { FollowingSection } from "./followingSection";
import { LikedPostsSection } from "./likedPostsSection";
import { errorMessage } from "../../../login/flow";
import { themeColor } from "../../../../lib/themeColor";

type ArtistProfileProps = {
    artist: ArtistRes;
    profile: UserRes;
    me: UserRes | null | undefined;
    headerMenu?: ReactNode;
};

function formatDate(value: string) {
    return new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" }).format(new Date(value));
}

export function ArtistProfile({ artist, profile, me, headerMenu }: ArtistProfileProps) {
    const router = useRouter();
    const isOwn = me?.username === profile.username;
    const [tab, setTab] = useState<"announcements" | "activity">("announcements");
    const [posts, setPosts] = useState<PostRes[]>();
    const [dates, setDates] = useState<DateRes[]>([]);
    const [venues, setVenues] = useState<Record<number, VenueRes>>({});
    const [following, setFollowing] = useState<boolean>();
    const [followBusy, setFollowBusy] = useState(false);
    const [followers, setFollowers] = useState(artist.followers);
    const [followError, setFollowError] = useState("");
    const [artistTheme, setArtistTheme] = useState<string>();

    const [tourModalPost, setTourModalPost] = useState<PostRes | null>(null);
    const [tourModalDates, setTourModalDates] = useState<TourConcertDate[]>([]);

    useEffect(() => {
        if (!profile.avatarUrl) {
            setArtistTheme(undefined);
            return;
        }
        let current = true;
        themeColor(profile.avatarUrl).then(color => {
            if (current) {
                setArtistTheme(color ?? undefined);
                document.querySelector<HTMLElement>("#user-profile")?.style.setProperty("--artist-theme", color ?? "#2b1d17");
            }
        });
        return () => {
            current = false;
            document.querySelector<HTMLElement>("#user-profile")?.style.removeProperty("--artist-theme");
        };
    }, [profile.avatarUrl]);

    useEffect(() => {
        let current = true;
        API.listPosts({ artists: [profile.username], limit: 20 })
            .then(async ({ posts: loadedPosts }) => {
                if (!current) return;
                setPosts(loadedPosts);
                const loadedDates = await Promise.all(loadedPosts.slice(0, 5).map(post =>
                    API.listPostDates(post.id, { limit: 10 })
                        .then(result => result.dates)
                        .catch(error => {
                            console.warn(`Couldn't load dates for post ${post.id}:`, error);
                            return [];
                        })
                ));
                if (current) {
                    const upcomingDates = loadedDates.flat()
                        .filter(date => new Date(date.startTime).getTime() >= Date.now())
                        .sort((a, b) => a.startTime.localeCompare(b.startTime))
                        .slice(0, 3);
                    setDates(upcomingDates);

                    const venueIds = [...new Set(upcomingDates
                        .map(date => date.venue)
                        .filter((venue): venue is number => venue !== null))];
                    const venueResults = await Promise.all(venueIds.map(async id => {
                        try {
                            return await API.getVenue(id);
                        } catch {
                            return null;
                        }
                    }));
                    if (current) {
                        setVenues(Object.fromEntries(venueResults
                            .filter((result): result is { venue: VenueRes } => result !== null)
                            .map(result => [result.venue.id, result.venue])));
                    }
                }
            })
            .catch(error => {
                console.warn(`Couldn't load announcements of ${profile.username}:`, error);
                if (current) setPosts([]);
            });
        return () => { current = false; };
    }, [profile.username]);

    useEffect(() => {
        if (isOwn || !me) {
            setFollowing(false);
            return;
        }
        let current = true;
        API.checkFollow(profile.username)
            .then(({ following: loaded }) => { if (current) setFollowing(loaded); })
            .catch(() => { if (current) setFollowing(false); });
        return () => { current = false; };
    }, [isOwn, me, profile.username]);

    async function toggleFollow() {
        if (!me) {
            window.location.href = "/login";
            return;
        }
        setFollowBusy(true);
        setFollowError("");
        try {
            if (following) await API.unfollowArtist(profile.username);
            else await API.followArtist(profile.username);
            const nextFollowing = !following;
            setFollowing(nextFollowing);
            setFollowers(count => Math.max(0, count + (nextFollowing ? 1 : -1)));
        } catch (error) {
            setFollowError(errorMessage(error));
        } finally {
            setFollowBusy(false);
        }
    }

    async function handleSelectPost(post: PostRes) {
        try {
            const { dates: postDates } = await API.listPostDates(post.id, { limit: 50 });
            if (postDates.length === 0) return;

            if (postDates.length === 1) {
                router.push(`/concert/${postDates[0].id}?postId=${post.id}`);
                return;
            }

            const uniqueVenueIds = [...new Set(postDates.map(d => d.venue).filter((v): v is number => v !== null))];
            const fetchedVenues: Record<number, VenueRes> = { ...venues };

            await Promise.all(uniqueVenueIds.map(async (vId) => {
                if (!fetchedVenues[vId]) {
                    try {
                        const { venue } = await API.getVenue(vId);
                        fetchedVenues[vId] = venue;
                    } catch {
                        // Ignorar si falla la carga de un recinto individual
                    }
                }
            }));

            setTourModalDates(postDates.map(d => ({
                id: d.id,
                dateLabel: formatDate(d.startTime),
                venueName: d.venue !== null ? (fetchedVenues[d.venue]?.name ?? "Venue TBA") : "Venue TBA",
                ticketsUrl: d.ticketsUrl ?? undefined,
            })));
            setTourModalPost(post);
        } catch (error) {
            console.warn("Error opening post dates:", error);
        }
    }

    return <>
        <Header>
            {!isOwn && <HeaderToggle
                icon={StarIcon}
                pressedFilled
                label={following ? "Unfollow artist" : "Follow artist"}
                accent="#f9da60"
                pressed={following === true}
                disabled={followBusy || following === undefined}
                onToggle={toggleFollow}
            />}
            {headerMenu}
        </Header>
        <section
            className="artist-profile"
            style={{ "--artist-theme": artistTheme ?? "#2b1d17" } as CSSProperties}
        >
            <div className="artist-identity">
                <Avatar user={profile} size="xlarge" />
                <Typography variant="headline" align="center">{profile.name}</Typography>
                <Typography variant="caption" align="center">{`@${profile.username}`}</Typography>
                <Typography variant="caption" align="center">{`${followers} followers`}</Typography>
            </div>
            <FormError message={followError} className="artist-follow-error" />

            {isOwn ? <nav className="profile-tabs" aria-label="Artist profile sections">
                <button type="button" className={tab === "announcements" ? "selected" : ""} onClick={() => setTab("announcements")}>
                    Announcements
                </button>
                <button type="button" className={tab === "activity" ? "selected" : ""} onClick={() => setTab("activity")}>
                    Activity
                </button>
            </nav> : <PublicArtistContent
                artist={artist}
                profile={profile}
                posts={posts}
                dates={dates}
                venues={venues}
                onSelectPost={handleSelectPost}
                onSelectDate={(dateId, postId) => router.push(`/concert/${dateId}${postId ? `?postId=${postId}` : ""}`)}
            />}

            {isOwn && tab === "announcements" && <ArtistPosts posts={posts} artistName={profile.name} onSelectPost={handleSelectPost} />}
            {isOwn && tab === "activity" && <>
                <FollowingSection isOwn username={profile.username} />
                <LikedPostsSection isOwn username={profile.username} />
            </>}
        </section>

        {tourModalPost && (
            <TourPreviewModal
                post={{
                    id: tourModalPost.id,
                    title: tourModalPost.title,
                    owner: tourModalPost.owner,
                    artistName: profile.name,
                    bannerPic: tourModalPost.bannerUrl ?? undefined,
                    themeColor: tourModalPost.themeColor,
                    genre: tourModalPost.genre ?? undefined,
                    ageRating: tourModalPost.ageRating ?? undefined,
                    commentsEnabled: tourModalPost.commentsEnabled,
                    datesCount: tourModalPost.dates,
                    commentsCount: tourModalPost.comments,
                    likesCount: tourModalPost.likes,
                    initialLiked: tourModalPost.liked,
                }}
                dates={tourModalDates}
                onClose={() => setTourModalPost(null)}
                onSelectConcert={(concertId) => {
                    const postId = tourModalPost.id;
                    setTourModalPost(null);
                    router.push(`/concert/${concertId}?postId=${postId}`);
                }}
            />
        )}
    </>;
}

function PublicArtistContent({
    artist,
    profile,
    posts,
    dates,
    venues,
    onSelectPost,
    onSelectDate,
}: Pick<ArtistProfileProps, "artist" | "profile"> & {
    posts?: PostRes[];
    dates: DateRes[];
    venues: Record<number, VenueRes>;
    onSelectPost: (post: PostRes) => void;
    onSelectDate: (dateId: number, postId?: number) => void;
}) {
    return <>
        {dates[0] && <section
            className="artist-close-widget"
            style={{ cursor: "pointer" }}
            onClick={() => onSelectDate(dates[0].id, (dates[0] as { post?: number }).post)}
        >
            <div>
                <Typography variant="caption">CLOSE TO YOU</Typography>
                <Typography variant="subtitle">{formatDate(dates[0].startTime)}</Typography>
                <Typography variant="caption">
                    {dates[0].venue === null ? artist.city || "Venue to be announced" : venues[dates[0].venue]?.name || artist.city || "Venue to be announced"}
                </Typography>
            </div>
            {dates[0].ticketsUrl && <Button label="Buy Tickets" href={dates[0].ticketsUrl} target="_blank" size="small" />}
        </section>}

        <section className="artist-section" aria-labelledby="next-dates-heading">
            <Typography variant="title" id="next-dates-heading">Next Dates</Typography>
            {dates.length === 0 ? <Typography variant="caption">No upcoming dates.</Typography> : dates.map(date =>
                <div
                    className="artist-date"
                    key={date.id}
                    style={{ cursor: "pointer" }}
                    onClick={() => onSelectDate(date.id, (date as { post?: number }).post)}
                >
                    <div>
                        <Typography variant="subtitle">{formatDate(date.startTime)}</Typography>
                        <Typography variant="caption">{date.venue === null ? "Venue to be announced" : venues[date.venue]?.name || artist.city || "Venue to be announced"}</Typography>
                    </div>
                    {date.ticketsUrl && <Button label="Buy Tickets" href={date.ticketsUrl} target="_blank" size="small" />}
                </div>
            )}
        </section>

        <section className="artist-section">
            <Typography variant="title">{`About ${profile.name}`}</Typography>
            <Typography>{artist.biography ? artist.biography.replace(/\\n/g, "\n").replace(/<br\s*\/?>/gi, "\n") : "This artist has not added a biography yet."}</Typography>
        </section>

        <section className="artist-section" aria-labelledby="latest-posts-heading">
            <Typography variant="title" id="latest-posts-heading">Latest Posts</Typography>
            <ArtistPosts posts={posts} artistName={profile.name} onSelectPost={onSelectPost} />
        </section>
    </>;
}

function ArtistPosts({
    posts,
    artistName,
    onSelectPost,
}: {
    posts?: PostRes[];
    artistName?: string;
    onSelectPost: (post: PostRes) => void;
}) {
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
            onSelect={() => onSelectPost(post)}
        />)}
    </div>;
}
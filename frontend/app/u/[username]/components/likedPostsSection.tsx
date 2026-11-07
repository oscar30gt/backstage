import { Typography } from "../../../../components/typography";
import { TicketPost } from "../../../../components/post/ticketPost";
import { useLikedPosts } from "../hooks/useLikedPosts";

interface LikedPostsSectionProps {
    isOwn: boolean | undefined;
    username: string;
}

export function LikedPostsSection({ isOwn, username }: LikedPostsSectionProps) {
    const { posts, loading, loadingMore, nextCursor, error, loadMore } = useLikedPosts(
        username,
        isOwn,
    );

    return <section className="liked-posts" aria-labelledby="liked-posts-heading">
        <Typography variant="title" id="liked-posts-heading">Liked Posts</Typography>
        {isOwn === undefined ? null
            : loading ? <Typography variant="caption" className="section-status">Loading...</Typography>
                : error && posts.length === 0 ? <Typography variant="caption" className="section-status">Couldn't load liked posts.</Typography>
                    : posts.length === 0 ? <Typography variant="caption" className="section-status">No liked posts yet.</Typography>
                        : <div
                            className="liked-posts-list"
                            onScroll={event => {
                                const element = event.currentTarget;
                                if (element.scrollTop + element.clientHeight >= element.scrollHeight - 120) loadMore();
                            }}
                        >
                            {posts.map(post => <TicketPost
                                key={post.id}
                                id={post.id}
                                title={post.title}
                                owner={post.owner}
                                bannerPic={post.bannerUrl ?? undefined}
                                themeColor={post.themeColor}
                                genre={post.genre ?? undefined}
                                ageRating={post.ageRating ?? undefined}
                                commentsEnabled={post.commentsEnabled}
                                datesCount={post.dates}
                                commentsCount={post.comments}
                                likesCount={post.likes}
                                initialLiked={post.liked}
                            />)}
                            {loadingMore && <Typography variant="caption" className="section-status">Loading...</Typography>}
                            {error && posts.length > 0 && <Typography variant="caption" className="section-status">Couldn't load more liked posts.</Typography>}
                            {!nextCursor && <Typography variant="label" className="sr-only">End of liked posts</Typography>}
                        </div>}
    </section>;
}

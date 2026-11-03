interface LikedPostsSectionProps {
    isOwn: boolean | undefined;
    profileName: string;
}

export function LikedPostsSection({ isOwn, profileName }: LikedPostsSectionProps) {
    return <section className="liked-posts" aria-labelledby="liked-posts-heading">
        <h2 id="liked-posts-heading">Liked Posts</h2>
        {isOwn === false
            ? <p className="section-status">{profileName}'s liked posts are private.</p>
            : isOwn === true
                ? <p className="section-status">Liked posts will appear here soon.</p>
                : null}
    </section>;
}

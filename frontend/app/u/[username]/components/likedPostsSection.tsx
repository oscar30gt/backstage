import { Typography } from "../../../../components/typography";

interface LikedPostsSectionProps {
    isOwn: boolean | undefined;
    profileName: string;
}

export function LikedPostsSection({ isOwn, profileName }: LikedPostsSectionProps) {
    return <section className="liked-posts" aria-labelledby="liked-posts-heading">
        <Typography variant="title" id="liked-posts-heading">Liked Posts</Typography>
        {isOwn === false
            ? <Typography variant="caption" className="section-status">{`${profileName}'s liked posts are private.`}</Typography>
            : isOwn === true
                ? <Typography variant="caption" className="section-status">Liked posts will appear here soon.</Typography>
                : null}
    </section>;
}

import { Typography } from "../../../../components/typography";

interface AboutArtistProps {

    /** Name of the artist, for the title. */
    name: string;

    /** Their biography, `null` if they haven't written one. */
    biography: string | null;
}

/**
 * Biography of an artist, keeping its line breaks.
 *
 * @example
 * <AboutArtist name={profile.name} biography={artist.biography} />
 */
export function AboutArtist({ name, biography }: AboutArtistProps) {
    return <section className="artist-section">
        <Typography variant="title">{`About ${name}`}</Typography>
        <Typography className="biography">
            {biography ? biography.replace(/\\n/g, "\n").replace(/<br\s*\/?>/gi, "\n") : "This artist has not added a biography yet."}
        </Typography>
    </section>;
}

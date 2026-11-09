import "./aboutArtist.css";

import { Typography } from "@/components/typography";
import { Format } from "@/lib/format";

/**
 * Props for the `AboutArtist` component.
 */
export interface AboutArtistProps {

    /**
     * Name of the artist, for the title.
     */
    name: string;

    /**
     * Their biography, `null` if they haven't written one.
     */
    biography: string | null;
}

/**
 * Biography of an artist, keeping its line breaks.
 *
 * @example
 * <AboutArtist name={profile.name} biography={artist.biography} />
 */
export function AboutArtist({ name, biography }: AboutArtistProps) {

    return (
        <section className="artist-section about-artist">
            <Typography variant="title">{`About ${name}`}</Typography>
            <Typography className="about-artist-biography">{Format.biography(biography)}</Typography>
        </section>
    );
}

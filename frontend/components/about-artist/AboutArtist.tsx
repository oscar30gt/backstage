"use client";

import "./aboutArtist.css";

import { Location01Icon } from "@hugeicons/core-free-icons";
import { useLayoutEffect, useRef, useState } from "react";

import { Icon } from "@/components/icon";
import { Sheet } from "@/components/sheet";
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
     * City they're based in, shown after the biography. `null` or left out shows none.
     */
    city?: string | null;

    /**
     * Their biography, `null` if they haven't written one.
     */
    biography: string | null;

    /**
     * Classes of the section, for the page's spacing, e.g. `"artist-section"`.
     */
    className?: string;
}

/**
 * Biography of an artist, justified and keeping its line breaks, followed by the city they're
 * based in if known. A long one is cut to a few lines, its last one fading into a "read more" button that
 * opens the whole of it in a sheet.
 *
 * @example
 * <AboutArtist name={profile.name} city={artist.city} biography={artist.biography} className="artist-section" />
 */
export function AboutArtist({ name, city, biography, className }: AboutArtistProps) {

    const clamp = useRef<HTMLDivElement>(null);
    // Longer than the clamp, so it's cut and can be read whole in the sheet
    const [clamped, setClamped] = useState(false);
    const [reading, setReading] = useState(false);
    const text = Format.biography(biography);

    // Measured again when its width (and so its lines) changes
    useLayoutEffect(() => {
        const element = clamp.current;
        if (!element) return;
        const measure = () => setClamped(element.scrollHeight > element.clientHeight + 1);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [text]);

    return (
        <section className={className ? `about-artist ${className}` : "about-artist"}>
            <Typography variant="title">{`About ${name}`}</Typography>
            {city && <div className="about-artist-city">
                <Icon icon={Location01Icon} size="s" />
                <Typography variant="caption" as="span">{city}</Typography>
            </div>}
            <div ref={clamp} className="about-artist-clamp">
                <Typography className="about-artist-biography">{text}</Typography>
                {clamped && <button type="button" className="about-artist-more" onClick={() => setReading(true)}>
                    read more
                </button>}
            </div>

            {reading && <Sheet title={`About ${name}`} resizable onClose={() => setReading(false)}>
                <Typography className="about-artist-biography">{text}</Typography>
            </Sheet>}
        </section>
    );
}

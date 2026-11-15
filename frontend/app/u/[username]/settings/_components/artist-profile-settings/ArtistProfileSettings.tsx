import "./artistProfileSettings.css";

import { type SubmitEvent, useEffect, useId, useState } from "react";

import { Button } from "@/components/buttons";
import { FormError, Textfield } from "@/components/forms";
import { GenreBubble } from "@/components/genre-bubble";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useIsArtist } from "@/hooks/useLoggedUser";
import { API } from "@/lib/api/endpoints";
import { type ArtistRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { GENRES, genreValue } from "@/lib/genres";

// ---- Artist profile form ----

/** Longest biography the backend accepts. */
const MAX_BIOGRAPHY_LENGTH = 5000;

/**
 * Edits the artist profile of the logged in user. It's loaded when shown, and saved all at
 * once with the button. Genres are picked from `GENRES`, as many as wanted.
 */
function ArtistProfileForm() {

    const [artist, setArtist] = useState<ArtistRes>();
    const [biography, setBiography] = useState("");
    const [city, setCity] = useState("");
    // Saved values, see `genreValue`
    const [genres, setGenres] = useState<string[]>([]);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const biographyId = useId();
    const genresId = useId();

    /** Shows the profile as the backend has it. */
    function show(loaded: ArtistRes) {
        setArtist(loaded);
        setBiography(loaded.biography ?? "");
        setCity(loaded.city ?? "");
        setGenres(loaded.genres);
    }

    useEffect(() => {
        let current = true;
        API.getMyArtistProfile()
            .then(({ artist: loaded }) => { if (current) show(loaded); })
            .catch((e) => { if (current) setError(errorMessage(e)); })
            .finally(() => { if (current) setLoading(false); });
        return () => { current = false; };
    }, []);

    async function save(e: SubmitEvent) {
        e.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const result = await API.editMyArtistProfile({
                biography: biography.trim() || null,
                city: city.trim() || null,
                genres,
            });
            show(result.artist);
            setMessage("Artist profile saved.");
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    }

    if (loading) return <ArtistProfileFormSkeleton />;
    if (!artist) return <FormError message={error || "Artist profile unavailable."} />;

    return (
        <form className="artist-profile-form" onSubmit={save}>
            <Textfield label="City" placeholder="City" value={city} onChange={setCity} />
            <span id={genresId} className="artist-profile-label">Genres</span>
            <div className="artist-profile-genres" role="group" aria-labelledby={genresId}>
                {GENRES.map((name) => {
                    const genre = genreValue(name);
                    const selected = genres.includes(genre);
                    return <GenreBubble
                        key={genre}
                        name={name}
                        selected={selected}
                        onToggle={() => setGenres(selected ? genres.filter((other) => other !== genre) : [...genres, genre])}
                    />;
                })}
            </div>
            <label htmlFor={biographyId} className="artist-profile-label">Biography</label>
            <textarea
                id={biographyId}
                value={biography}
                onChange={(e) => setBiography(e.target.value)}
                maxLength={MAX_BIOGRAPHY_LENGTH}
                className="artist-profile-biography"
            />
            <FormError message={error} />
            {message && <Typography variant="caption" className="artist-profile-saved">{message}</Typography>}
            <Button label={saving ? "Saving..." : "Save changes"} type="submit" size="small" disabled={saving} />
        </form>
    );
}

/** Placeholder of `ArtistProfileForm` while it loads, laid out like it. */
function ArtistProfileFormSkeleton() {

    return (
        <div className="artist-profile-form-skeleton" aria-busy="true" aria-label="Loading artist profile">
            <Skeleton textfield />
            <Skeleton text="caption" width="3.5rem" />
            <Skeleton className="artist-profile-genres-skeleton" />
            <Skeleton text="caption" width="4.5rem" />
            <Skeleton className="artist-profile-biography-skeleton" />
            <Skeleton button="small" width="7rem" />
        </div>
    );
}

// ---- Artist profile settings ----

/**
 * Artist Profile section of the settings: the city, genres and biography of the user's artist
 * profile. Its form waits for the account first: opened before the roles are known, it isn't
 * loaded for someone who isn't an artist.
 */
export function ArtistProfileSettings() {

    const isArtist = useIsArtist();

    return (
        <div className="settings-page">
            <section>
                <Typography variant="caption">This information is shown on your public artist profile.</Typography>
                {isArtist ? <ArtistProfileForm /> : <ArtistProfileFormSkeleton />}
            </section>
        </div>
    );
}

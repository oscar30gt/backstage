import { SubmitEvent, useEffect, useId, useState } from "react";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Textfield } from "../../../../../components/forms/textfield";
import { Typography } from "../../../../../components/typography";
import { API } from "../../../../../lib/api/endpoints";
import type { ArtistRes } from "../../../../../lib/api/types";
import { errorMessage } from "../../../../login/flow";

/**
 * Artist Profile section of the settings: the city, genres and biography of the user's artist profile.
 */
export function ArtistProfilePage() {
    return <div className="settings-page">
        <section>
            <Typography variant="caption">This information is shown on your public artist profile.</Typography>
            <ArtistProfileForm />
        </section>
    </div>;
}


// -------- Artist Profile Form ---------------------------------------------------------


/** Longest biography the backend accepts. */
const MAX_BIOGRAPHY_LENGTH = 5000;

/**
 * Edits the artist profile of the logged in user. It's loaded when shown, and saved all at
 * once with the button. Genres are written separated by commas.
 */
function ArtistProfileForm() {
    const [artist, setArtist] = useState<ArtistRes>();
    const [biography, setBiography] = useState("");
    const [city, setCity] = useState("");
    const [genres, setGenres] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const biographyId = useId();

    /** Shows the profile as the backend has it. */
    function show(loaded: ArtistRes) {
        setArtist(loaded);
        setBiography(loaded.biography ?? "");
        setCity(loaded.city ?? "");
        setGenres(loaded.genres.join(", "));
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
                genres: genres.split(",").map((genre) => genre.trim()).filter(Boolean),
            });
            show(result.artist);
            setMessage("Artist profile saved.");
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    }

    if (loading) return <Typography>Loading artist profile...</Typography>;
    if (!artist) return <FormError message={error || "Artist profile unavailable."} />;

    return <form onSubmit={save}>
        <Textfield label="City" placeholder="City" value={city} onChange={setCity} />
        <Textfield label="Genres" placeholder="Genres, separated by commas" value={genres} onChange={setGenres} />
        <label htmlFor={biographyId} style={{ color: "var(--backstage-textfield-placeholder)", fontSize: "0.8125rem" }}>
            Biography
        </label>
        <textarea
            id={biographyId}
            value={biography}
            onChange={(e) => setBiography(e.target.value)}
            maxLength={MAX_BIOGRAPHY_LENGTH}
            style={{
                background: "transparent",
                border: "1px solid var(--backstage-textfield-border)",
                borderRadius: "0.75rem",
                color: "var(--backstage-primary)",
                font: "inherit",
                minHeight: "10rem",
                padding: "0.75rem",
                resize: "vertical",
            }}
        />
        <FormError message={error} />
        {message && <Typography variant="caption" style={{ color: "var(--backstage-color-success)" }}>{message}</Typography>}
        <Button label={saving ? "Saving..." : "Save changes"} type="submit" size="small" disabled={saving} />
    </form>;
}

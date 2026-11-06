"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Textfield } from "../../../../../components/forms/textfield";
import { Typography } from "../../../../../components/typography";
import { API } from "../../../../../lib/api/endpoints";
import type { ArtistRes } from "../../../../../lib/api/types";
import { errorMessage } from "../../../../login/flow";

export function ArtistProfileForm() {
    const [artist, setArtist] = useState<ArtistRes>();
    const [biography, setBiography] = useState("");
    const [city, setCity] = useState("");
    const [genres, setGenres] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let current = true;
        API.getMyArtistProfile()
            .then(({ artist: loaded }) => {
                if (!current) return;
                setArtist(loaded);
                setBiography(loaded.biography ?? "");
                setCity(loaded.city ?? "");
                setGenres(loaded.genres.join(", "));
            })
            .catch(e => { if (current) setError(errorMessage(e)); })
            .finally(() => { if (current) setLoading(false); });
        return () => { current = false; };
    }, []);

    async function save(event: FormEvent) {
        event.preventDefault();
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const result = await API.editMyArtistProfile({
                biography: biography.trim() || null,
                city: city.trim() || null,
                genres: genres.split(",").map(genre => genre.trim()).filter(Boolean),
            });
            setArtist(result.artist);
            setBiography(result.artist.biography ?? "");
            setCity(result.artist.city ?? "");
            setGenres(result.artist.genres.join(", "));
            setMessage("Artist profile saved.");
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    }

    if (loading) return <Typography>Loading artist profile...</Typography>;
    if (!artist) return <FormError message={error || "Artist profile unavailable."} />;

    return <form className="artist-profile-form" onSubmit={save}>
        <Typography variant="title">Artist profile</Typography>
        <Typography variant="caption">This information is shown on your public artist profile.</Typography>
        <Textfield label="City" placeholder="City" value={city} onChange={setCity} />
        <Textfield label="Genres" placeholder="Genres, separated by commas" value={genres} onChange={setGenres} />
        <label className="artist-profile-textarea-label" htmlFor="artist-biography">Biography</label>
        <textarea id="artist-biography" value={biography} onChange={event => setBiography(event.target.value)} maxLength={5000} />
        <FormError message={error} />
        {message && <Typography variant="caption" className="artist-profile-success">{message}</Typography>}
        <Button label={saving ? "Saving..." : "Save changes"} type="submit" disabled={saving} />
    </form>;
}

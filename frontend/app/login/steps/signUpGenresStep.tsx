import { SubmitEvent, useState } from "react";
import { Button } from "../../../components/button";
import { FormError } from "../../../components/forms/formError";
import { BottomActions } from "../../../components/layout/bottomActions";
import { SlideItem } from "../../../components/animation/slideItem";
import { Avatars, Profiles, UserProfile } from "../../../lib/users";
import { GenreBubble } from "../components/genreBubble";
import { displayName, errorMessage, FormStepProps, GENRES, MAX_GENRES } from "../flow";

/** Gap in the stagger between bubbles: small, so they ripple in quickly. */
const BUBBLE_STAGGER = 0.2;

/** Props of `SignUpGenresStep`. */
export interface SignUpGenresStepProps extends FormStepProps {
    /** Called once the profile is created in the backend. */
    onCreated: (profile: UserProfile) => void;
}

/**
 * Last sign up screen, "Top genres?": pick exactly `MAX_GENRES` genres, then uploads the
 * picked picture, if any, and creates the profile in the backend.
 * The account already exists, it was created on the first screen.
 */
export function SignUpGenresStep({ form, update, onCreated }: SignUpGenresStepProps) {
    // What's being done, shown on the button. Empty when idle
    const [status, setStatus] = useState("");
    const loading = status !== "";
    const [error, setError] = useState("");

    const { genres } = form;
    const full = genres.length >= MAX_GENRES;

    // Deselects a picked genre, or picks it if there is room left
    const toggle = (genre: string) => {
        if (genres.includes(genre)) update({ genres: genres.filter((g) => g !== genre) });
        else if (!full) update({ genres: [...genres, genre] });
    };

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setError("");

        try {
            let avatarUrl = form.avatarUrl;
            if (avatarUrl && Avatars.isLocal(avatarUrl)) {
                setStatus("Uploading picture...");
                avatarUrl = await Avatars.upload(avatarUrl);
                // Kept as uploaded, so trying again (e.g. username taken) doesn't upload it twice
                update({ avatarUrl });
            }

            setStatus("Creating account...");
            // TODO: send the genres once the backend accepts them, POST /api/users doesn't yet
            const profile = await Profiles.create({ username: form.username, name: displayName(form), avatarUrl });
            onCreated(profile);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setStatus("");
        }
    }

    // Items after the bubbles continue the stagger where they end
    const afterBubbles = GENRES.length * BUBBLE_STAGGER;

    return <form onSubmit={submit}>
        <div className="genres">
            {GENRES.map((genre, i) => {
                const selected = genres.includes(genre);
                return <SlideItem key={genre} index={i * BUBBLE_STAGGER}>
                    <GenreBubble
                        name={genre}
                        selected={selected}
                        disabled={!selected && full}
                        onToggle={() => toggle(genre)}
                    />
                </SlideItem>;
            })}
        </div>
        <SlideItem index={afterBubbles}>
            <p className="counter">{genres.length}/{MAX_GENRES}</p>
        </SlideItem>
        <FormError message={error} />

        <BottomActions>
            <SlideItem index={afterBubbles + 1}>
                <Button
                    label={status || "Create Account"}
                    type="submit"
                    disabled={loading || !full}
                />
            </SlideItem>
        </BottomActions>
    </form>;
}

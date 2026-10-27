import { SubmitEvent, useState } from "react";
import { Button } from "../../../components/button";
import { FormError } from "../../../components/forms/formError";
import { BottomActions } from "../../../components/layout/bottomActions";
import { SlideItem } from "../../../components/animation/slideItem";
import { UserProfile, users } from "../../../lib/users";
import { GenreBubble } from "../components/genreBubble";
import { displayName, errorMessage, FormStepProps, GENRES, MAX_GENRES } from "../flow";

/** Gap in the stagger between bubbles: small, so they ripple in quickly. */
const BUBBLE_STAGGER = 0.2;

/** Props of {@link SignUpGenresStep}. */
export interface SignUpGenresStepProps extends FormStepProps {
    /** Called once the profile is created in the backend. */
    onCreated: (profile: UserProfile) => void;
}

/**
 * Last sign up screen, "Top genres?": pick exactly {@link MAX_GENRES} genres, then creates the
 * profile in the backend. The account already exists, it was created on the first screen.
 */
export function SignUpGenresStep({ form, update, onCreated }: SignUpGenresStepProps) {
    const [loading, setLoading] = useState(false);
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
        setLoading(true);
        setError("");

        try {
            // TODO: send the genres once the backend accepts them, POST /api/users doesn't yet
            const profile = await users.create({ username: form.username, name: displayName(form), avatar: null });
            onCreated(profile);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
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
                    label={loading ? "Creating account..." : "Create Account"}
                    type="submit"
                    disabled={loading || !full}
                />
            </SlideItem>
        </BottomActions>
    </form>;
}

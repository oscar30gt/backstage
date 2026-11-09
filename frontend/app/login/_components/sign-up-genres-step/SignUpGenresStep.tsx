import "./signUpGenresStep.css";

import { type SubmitEvent, useState } from "react";

import { SlideItem } from "@/components/animation";
import { Button } from "@/components/buttons";
import { FormError } from "@/components/forms";
import { BottomActions } from "@/components/layout";
import { Typography } from "@/components/typography";
import { Account } from "@/lib/account";
import { type UserRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { GENRES } from "@/lib/genres";

import { displayName, type FormStepProps, MAX_GENRES } from "../../_utils/flow";
import { GenreBubble } from "../genre-bubble/GenreBubble";

/** Gap in the stagger between bubbles: small, so they ripple in quickly. */
const BUBBLE_STAGGER = 0.2;

/**
 * Props for the `SignUpGenresStep` component.
 */
export interface SignUpGenresStepProps extends FormStepProps {

    /**
     * Called once the profile is created in the backend.
     */
    onCreated: (profile: UserRes) => void;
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
            setStatus("Creating account...");
            // TODO: send the genres once the backend accepts them, POST /api/users doesn't yet
            const profile = await Account.create({ username: form.username, name: displayName(form), avatarUrl: form.avatarUrl });
            onCreated(profile);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setStatus("");
        }
    }

    // Items after the bubbles continue the stagger where they end
    const afterBubbles = GENRES.length * BUBBLE_STAGGER;

    return (
        <form className="sign-up-genres-step" onSubmit={submit}>
            <div className="genres-list">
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
                <Typography variant="label" bold className="genres-counter">{`${genres.length}/${MAX_GENRES}`}</Typography>
            </SlideItem>
            <FormError message={error} />

            <BottomActions>
                <SlideItem index={afterBubbles + 1}>
                    <Button
                        label={status || "Create Account"}
                        type="submit"
                        fill
                        disabled={loading || !full}
                    />
                </SlideItem>
            </BottomActions>
        </form>
    );
}

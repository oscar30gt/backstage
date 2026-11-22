import { type SubmitEvent, useState } from "react";

import { SlideItem } from "@/components/animation";
import { Button } from "@/components/buttons";
import { FormError } from "@/components/forms";
import { GenreBubble } from "@/components/genre-bubble";
import { BottomActions } from "@/components/layout";
import { Typography } from "@/components/typography";
import { Account } from "@/lib/account";
import { errorMessage } from "@/lib/errors";
import { Format } from "@/lib/format";
import { FAVORITE_GENRES, GENRES } from "@/lib/genres";

import { type ProfileFormProps, useOpen } from "../flow";

/** Gap in the stagger between bubbles: small, so they ripple in quickly. */
const BUBBLE_STAGGER = 0.2;

/** Items after the bubbles continue the stagger where they end. */
const AFTER_BUBBLES = GENRES.length * BUBBLE_STAGGER;

/**
 * Last sign up screen, "Top genres?": pick exactly `FAVORITE_GENRES` genres, then creates the
 * profile. The account already exists, it was created on the first screen.
 */
export function GenresPage({ form, update }: ProfileFormProps) {

    const open = useOpen();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const { genres } = form;
    const full = genres.length >= FAVORITE_GENRES;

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
            const profile = await Account.create({ ...form, name: form.name.trim() || form.username });
            open("done", { replace: true, title: `Welcome, ${Format.firstName(profile.name)}` });
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    return (
        <form className="genres-page" onSubmit={submit}>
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
            <SlideItem index={AFTER_BUBBLES}>
                <Typography variant="label" bold className="genres-counter">
                    {`${genres.length}/${FAVORITE_GENRES}`}
                </Typography>
            </SlideItem>
            <FormError message={error} />

            <BottomActions>
                <SlideItem index={AFTER_BUBBLES + 1}>
                    <Button 
                    label={loading ? "Creating account..." : "Create Account"} 
                    type="submit" 
                    disabled={loading || !full} 
                    fill
                />
                </SlideItem>
            </BottomActions>
        </form>
    );
}

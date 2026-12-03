import { type SubmitEvent, useState } from "react";

import { SlideItem } from "@/components/animation";
import { Button } from "@/components/buttons";
import { BubblePicker, FormError } from "@/components/forms";
import { BottomActions } from "@/components/layout";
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
        <form onSubmit={submit}>
            <BubblePicker
                label="Genres"
                options={GENRES}
                values={genres}
                onChange={(genres) => update({ genres })}
                max={FAVORITE_GENRES}
                stagger={BUBBLE_STAGGER}
            />
            <FormError message={error} />

            <BottomActions>
                <SlideItem index={AFTER_BUBBLES + 1}>
                    <Button 
                    label={loading ? "Creating account..." : "Create Account"} 
                    type="submit" 
                    disabled={loading || genres.length < FAVORITE_GENRES} 
                    fill
                />
                </SlideItem>
            </BottomActions>
        </form>
    );
}

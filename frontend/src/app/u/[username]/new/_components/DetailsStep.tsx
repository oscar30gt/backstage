"use client";

import { type FormEvent, useState } from "react";

import { Button } from "@/components/buttons";
import { Combobox, FormError, Select, Textfield } from "@/components/forms";
import { BottomActions } from "@/components/layout";
import { useNavigation } from "@/components/navigation";
import { AGE_RATING_OPTIONS } from "@/lib/ageRatings";

import { detailsError, GENRE_OPTIONS, type PostDetails } from "../_utils/draft";
import { HorizontalTicket } from "./horizontal-ticket/HorizontalTicket";
import { MentionsField } from "./mentions-field/MentionsField";

/**
 * Props for the `DetailsStep` component.
 */
export interface DetailsStepProps {

    /**
     * Username of the artist posting, who can't mention themselves.
     */
    me: string;

    /**
     * Details of the draft.
     */
    details: PostDetails;

    /**
     * Color read from the picture, for the ticket's sides.
     */
    themeColor: string;

    /**
     * Called with the fields that changed.
     */
    onChange: (changes: Partial<PostDetails>) => void;
}

/**
 * First step of a new post: its picture, title, genre, age rating, description and the artists
 * it mentions.
 */
export function DetailsStep({ me, details, themeColor, onChange }: DetailsStepProps) {

    const { open } = useNavigation();
    const [error, setError] = useState("");

    /** Checks the details, then opens the dates. */
    function next(e: FormEvent) {
        e.preventDefault();
        const problem = detailsError(details);
        setError(problem ?? "");
        if (!problem) open("dates");
    }

    return (
        <form className="new-post-step" onSubmit={next}>
            <HorizontalTicket
                image={details.imageUrl}
                // The default color is meant for the post's ticket: without a picture, the sides stay grey
                color={details.imageUrl ? themeColor : undefined}
                onPick={(imageUrl) => onChange({ imageUrl })}
            />
            <Textfield placeholder="Title" value={details.title} onChange={(title) => onChange({ title })} />
            <div className="new-post-row">
                <Combobox placeholder="Genre" options={GENRE_OPTIONS} value={details.genre} onChange={(genre) => onChange({ genre })} />
                <Select placeholder="Age rating" options={AGE_RATING_OPTIONS} value={details.ageRating} onChange={(ageRating) => onChange({ ageRating })} />
            </div>
            <Textfield placeholder="Description" multiline value={details.description} onChange={(description) => onChange({ description })} />
            <MentionsField me={me} mentions={details.mentions} onChange={(mentions) => onChange({ mentions })} />
            <FormError message={error} />
            <BottomActions>
                <Button label="Next" type="submit" fill />
            </BottomActions>
        </form>
    );
}

"use client";

import { type FormEvent, useState } from "react";

import { Button } from "@/components/buttons";
import { Combobox, FormError, Select, Textfield } from "@/components/forms";
import { BottomActions } from "@/components/layout";
import { useNavigation } from "@/components/navigation";

import { AGE_RATING_OPTIONS, detailsError, GENRE_OPTIONS, type PostDetails } from "../_utils/draft";
import { HorizontalTicket } from "./horizontal-ticket/HorizontalTicket";

/**
 * Props for the `DetailsStep` component.
 */
export interface DetailsStepProps {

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
 * First step of a new post: its picture, title, genre, age rating and description.
 */
export function DetailsStep({ details, themeColor, onChange }: DetailsStepProps) {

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
            <Textfield placeholder="Description" value={details.description} onChange={(description) => onChange({ description })} />
            <FormError message={error} />
            <BottomActions>
                <Button label="Next" type="submit" fill />
            </BottomActions>
        </form>
    );
}

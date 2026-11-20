"use client";

import "./ratingSheet.css";

import { StarIcon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Button } from "@/components/buttons";
import { Icon } from "@/components/icon";
import { Sheet, useSheet } from "@/components/sheet";
import { Typography } from "@/components/typography";

/** Stars that can be given. */
const STARS = [1, 2, 3, 4, 5];

/**
 * Props for the `RatingForm` component.
 */
interface RatingFormProps {

    /**
     * Stars it starts with, `0` for none.
     */
    initial: number;

    /**
     * Called with the stars picked, or `0` when skipped, before closing the sheet.
     */
    onSave: (rating: number) => void;
}

/**
 * Stars to pick, and the buttons to submit them or skip rating. Either one closes the sheet.
 */
function RatingForm({ initial, onSave }: RatingFormProps) {

    const { close } = useSheet();
    const [rating, setRating] = useState(initial);
    // Star under the pointer, previewed over the picked ones
    const [hovered, setHovered] = useState(0);

    function save(stars: number) {
        onSave(stars);
        close();
    }

    return (
        <div className="rating-form">
            <Typography align="center" className="rating-form-text">
                Leave a review to let other fans know about your experience at this concert.
            </Typography>

            <div className="rating-form-stars" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHovered(0)}>
                {STARS.map((star) => <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={rating === star}
                    aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                    data-active={(hovered || rating) >= star || undefined}
                    onMouseEnter={() => setHovered(star)}
                    onClick={() => setRating(star)}
                >
                    <Icon icon={StarIcon} size="l" filled />
                </button>)}
            </div>

            <div className="rating-form-buttons">
                <Button label="Submit" fill disabled={rating === 0} onClick={() => save(rating)} />
                <Button label="Skip" variant="secondary" fill onClick={() => save(0)} />
            </div>
        </div>
    );
}

/**
 * Props for the `RatingSheet` component.
 */
export interface RatingSheetProps {

    /**
     * Stars given before, `0` for none.
     */
    rating: number;

    /**
     * Called with the stars picked by Submit, or `0` by Skip: either way, the user was there.
     */
    onSave: (rating: number) => void;

    /**
     * Called once the sheet has slid away, saved or not. Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * Sheet to rate a concert the user went to, from one to five stars, or to skip rating it.
 * Closing it otherwise (outside, Escape) changes nothing.
 *
 * @example
 * {ratingOpen && <RatingSheet rating={rating} onSave={save} onClose={() => setRatingOpen(false)} />}
 */
export function RatingSheet({ rating, onSave, onClose }: RatingSheetProps) {

    return (
        <Sheet title="Been" onClose={onClose}>
            <RatingForm initial={rating} onSave={onSave} />
        </Sheet>
    );
}

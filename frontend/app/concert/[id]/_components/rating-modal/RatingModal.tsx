"use client";

import "./ratingModal.css";

import { useState } from "react";

/** Stars that can be given. */
const STARS = [1, 2, 3, 4, 5];

/**
 * Props for the `RatingModal` component.
 */
export interface RatingModalProps {

    /**
     * Title of the concert, for the question.
     */
    title: string;

    /**
     * Name of the venue.
     */
    venueName: string;

    /**
     * Stars picked so far, `0` for none.
     */
    rating: number;

    /**
     * Called with the stars picked.
     */
    onRate: (rating: number) => void;

    /**
     * Called by the Save button, once there are stars.
     */
    onSave: () => void;

    /**
     * Called when tapping outside the modal.
     */
    onClose: () => void;
}

/**
 * Modal to rate a concert the user went to, from one to five stars.
 *
 * @example
 * <RatingModal title={concert.title} venueName={concert.venueName} rating={rating} onRate={setRating} onSave={save} onClose={close} />
 */
export function RatingModal({ title, venueName, rating, onRate, onSave, onClose }: RatingModalProps) {

    // Star under the pointer, previewed over the picked ones
    const [hovered, setHovered] = useState(0);

    return (
        <div className="rating-modal" onClick={onClose}>
            <div className="rating-modal-panel" onClick={(e) => e.stopPropagation()}>
                <h3 className="rating-modal-title">{`How was ${title}?`}</h3>
                <p className="rating-modal-subtitle">{`Rate your experience at ${venueName}`}</p>

                <div className="rating-modal-stars">
                    {STARS.map((star) => <button
                        key={star}
                        type="button"
                        data-active={(hovered || rating) >= star || undefined}
                        onMouseEnter={() => setHovered(star)}
                        onMouseLeave={() => setHovered(0)}
                        onClick={() => onRate(star)}
                        aria-label={`${star} ${star === 1 ? "star" : "stars"}`}
                    >
                        ★
                    </button>)}
                </div>

                <button type="button" className="rating-modal-save" disabled={rating === 0} onClick={onSave}>Save Review</button>
            </div>
        </div>
    );
}

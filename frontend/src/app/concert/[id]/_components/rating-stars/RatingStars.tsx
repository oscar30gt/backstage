import "./ratingStars.css";

import { StarIcon } from "@hugeicons/core-free-icons";

import { Icon } from "@/components/icon";

/** Stars shown. */
const STARS = [1, 2, 3, 4, 5];

/**
 * Props for the `RatingStars` component.
 */
export interface RatingStarsProps {

    /**
     * Rating shown, from `0` to `5`. Rounded to half a star.
     */
    rating: number;
}

/**
 * Five small stars filled up to a rating, in halves, e.g. three and a half for `3.4`. Read as
 * "3.4 out of 5 stars" by assistive tech.
 *
 * @example
 * <RatingStars rating={avgRating} />
 */
export function RatingStars({ rating }: RatingStarsProps) {

    const halves = Math.round(rating * 2);

    return (
        <span className="rating-stars" role="img" aria-label={`${Number(rating.toFixed(1))} out of 5 stars`}>
            {STARS.map((star) => <span
                className="rating-stars-star"
                key={star}
                data-fill={halves >= star * 2 ? "full" : halves === star * 2 - 1 ? "half" : undefined}
            >
                <Icon icon={StarIcon} filled />
                <Icon icon={StarIcon} filled />
            </span>)}
        </span>
    );
}

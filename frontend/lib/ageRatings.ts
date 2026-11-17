/**
 * Age ratings a post can have: the minimum recommended age, `"0"` for all ages. Their `value`s
 * are what the backend saves (as numbers), written as text for the selects.
 */
export const AGE_RATING_OPTIONS = [
    { value: "0", label: "All ages" },
    { value: "12", label: "12+" },
    { value: "16", label: "16+" },
    { value: "18", label: "18+" },
];

/**
 * Highest age ratings the feed can be filtered by, each listing the posts rated up to it (and
 * those without a rating). 18 is left out: every post is rated up to 18, so it filters nothing.
 */
export const MAX_AGE_RATING_OPTIONS = [
    { value: 0, label: "All ages" },
    { value: 12, label: "Up to 12+" },
    { value: 16, label: "Up to 16+" },
];

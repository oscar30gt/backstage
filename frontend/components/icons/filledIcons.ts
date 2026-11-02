import { StarIcon } from "@hugeicons/core-free-icons";

/**
 * Icons that can be shown filled, by their webfont name (`hgi-<name>`).
 *
 * Hugeicons' filled styles aren't free, so these are the free outline icon's own shape,
 * filled. They're drawn from that shape both outlined and filled (not from the webfont,
 * whose drawing can differ a little), so filling one changes nothing else. That only works
 * for icons drawn as a single closed shape (star, heart, bookmark...).
 *
 * Each one is bundled with the app: add only the ones that are used.
 */
export const FILLED_ICONS: Record<string, typeof StarIcon> = {
    star: StarIcon,
};

import "./horizontalTicket.css";

import { type CSSProperties } from "react";

import { ImagePicker } from "@/components/forms";
import { Skeleton } from "@/components/skeleton";

/**
 * Props for the `HorizontalTicket` component.
 */
export interface HorizontalTicketProps {

    /**
     * Picture shown, empty for none yet.
     */
    image: string;

    /**
     * Color of the sides, the picture's. Dark grey without it.
     */
    color?: string;

    /**
     * Called with a local URL of the picked picture, see `ImagePicker`.
     */
    onPick: (url: string) => void;
}

/**
 * Picture of the post, picked on a horizontal ticket: the square picture in the middle, the
 * sides tinted with its color and a notch cut out of each. Clicking it opens the device's picker.
 *
 * @example
 * <HorizontalTicket image={details.imageUrl} color={themeColor} onPick={imageUrl => update({ imageUrl })} />
 */
export function HorizontalTicket({ image, color, onPick }: HorizontalTicketProps) {

    return (
        <div className="horizontal-ticket" style={color ? { "--ticket-tint": color } as CSSProperties : undefined}>
            <ImagePicker label="Post picture" value={image} onPick={onPick} ratio={1} />
        </div>
    );
}

/**
 * Placeholder of a `HorizontalTicket` while the page loads: the same ticket, with its notches,
 * and the square picture in the middle a bit lighter.
 *
 * @example
 * <HorizontalTicketSkeleton />
 */
export function HorizontalTicketSkeleton() {

    return (
        <Skeleton radius="none" className="horizontal-ticket-skeleton">
            {/* Not visible, needed for layout */}
            <div className="horizontal-ticket-skeleton-picture" />
        </Skeleton>
    );
}

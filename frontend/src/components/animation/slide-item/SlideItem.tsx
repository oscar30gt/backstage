import "./slideItem.css";

import { type CSSProperties, type ReactNode } from "react";

/**
 * Longest time, in milliseconds, a `SlideStage` takes to slide all its items out:
 * the maximum stagger delay plus the slide out duration.
 * Keep it in sync with the leave animation in slideItem.css.
 */
export const SLIDE_LEAVE_TOTAL_MS = 600 + 500;

/**
 * Props for the `SlideItem` component.
 */
export interface SlideItemProps {

    /**
     * Position of the item in the stagger. Each step delays its animation a bit more,
     * so items move one after another. Fractions give tighter gaps (e.g. `i * 0.2`).
     */
    index: number;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;

    /**
     * Content that slides.
     */
    children?: ReactNode;
}

/**
 * Wraps an item so it slides along with its `SlideStage`: in from the right
 * when the stage enters, out to the left when it leaves.
 *
 * It's a wrapper `<div>` instead of a class on the item itself, so the item can run
 * its own `transform` animations without overriding the slide.
 *
 * @example
 * <SlideStage phase="enter">
 *     <SlideItem index={0}><Textfield label="Email" /></SlideItem>
 *     <SlideItem index={1}><Button label="Next" /></SlideItem>
 * </SlideStage>
 */
export function SlideItem({ index, className = "", children }: SlideItemProps) {

    return (
        <div
            className={`backstage-slide-item ${className}`.trim()}
            // The index reaches the CSS as a variable, where it's turned into a delay
            style={{ "--slide-item-index": index } as CSSProperties}
        >
            {children}
        </div>
    );
}

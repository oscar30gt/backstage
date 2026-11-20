import "./slideStage.css";

import { type ReactNode } from "react";

/**
 * Which way the items of a `SlideStage` move.
 * - `"enter"`: they slide in from the right.
 * - `"leave"`: they slide out to the left.
 * - `"still"`: they're already in place, without animation (e.g. showing the same screen again).
 */
export type SlidePhase = "enter" | "leave" | "still";

/**
 * Props for the `SlideStage` component.
 */
export interface SlideStageProps {

    /**
     * Which way its `SlideItem`s move.
     */
    phase: SlidePhase;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;

    /**
     * Content of the stage, with `SlideItem`s anywhere inside.
     */
    children?: ReactNode;
}

/**
 * Groups the `SlideItem`s that animate together and tells them which way to move.
 *
 * Switching `phase` to `"leave"` slides them out, and nothing inside can be clicked meanwhile.
 * `"enter"` plays when the items mount, so give the stage a new `key` for each screen
 * to remount it and play the entrance again.
 *
 * @example
 * <SlideStage key={step} phase={phase}>
 *     <SlideItem index={0}>...</SlideItem>
 * </SlideStage>
 */
export function SlideStage({ phase, className = "", children }: SlideStageProps) {

    // The phase is exposed as an attribute, the slides' CSS picks their animation from it
    return (
        <div className={`backstage-slide-stage ${className}`.trim()} data-phase={phase}>
            {children}
        </div>
    );
}

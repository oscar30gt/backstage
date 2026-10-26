import { CSSProperties } from "react";
import "./slide.css";

export type SlidePhase = "enter" | "leave";

// Longest a stage takes to slide out: max stagger + slide out duration (keep in sync with slide.css)
export const SLIDE_LEAVE_TOTAL_MS = 600 + 500;

export interface SlideStageProps {
    phase: SlidePhase;
    className?: string;
    children?: React.ReactNode;
}

/**
 * Groups the items that slide together. On "enter" they slide in from the right,
 * on "leave" they slide out to the left. Give it a new `key` to play "enter" again.
 */
export function SlideStage({ phase, className = "", children }: SlideStageProps) {
    return (
        <div className={`backstage-slide-stage ${className}`.trim()} data-phase={phase}>
            {children}
        </div>
    );
}

export interface SlideProps {
    /** Position in the stagger: each step delays the item a bit more. Fractions are fine. */
    index: number;
    className?: string;
    children?: React.ReactNode;
}

export function Slide({ index, className = "", children }: SlideProps) {
    return (
        <div
            className={`backstage-slide ${className}`.trim()}
            style={{ "--slide-index": index } as CSSProperties}
        >
            {children}
        </div>
    );
}

import "./bottomActions.css";

import { type ReactNode } from "react";

/**
 * Props for the `BottomActions` component.
 */
export interface BottomActionsProps {

    /**
     * Actions to pin, usually buttons. The first one goes at the very bottom.
     */
    children?: ReactNode;
}

/**
 * Keeps its children at the bottom of the scrolling area it's in (a scrollable panel, or the
 * page when the body scrolls), stacked upwards: the first child sits at the very bottom and
 * the next ones go above it.
 *
 * It goes last in that area. It sticks to the bottom while the content above is longer than
 * the area, and takes up its own space, so the end of the content is never hidden under it.
 * To keep it at the bottom when the content is short, every parent between it and the
 * scrolling area must be a flex column that fills it (e.g. `min-height: 100dvh` on the page,
 * `flex: 1` on the ones inside). It never leaves its parent, and stops sticking if a parent
 * in between has its own `overflow`.
 *
 * It can live inside a `<form>`, so a submit button placed here still submits it.
 *
 * @example
 * <BottomActions>
 *     <Button label="Sign Up" variant="secondary" />
 *     <Button label="Log In" />
 * </BottomActions>
 */
export function BottomActions({ children }: BottomActionsProps) {

    return (
        <div className="backstage-bottom-actions">
            {children}
        </div>
    );
}

import "./bottomActions.css";

/** Props of {@link BottomActions}. */
export interface BottomActionsProps {
    /** Actions to pin, usually buttons. The first one goes at the very bottom. */
    children?: React.ReactNode;
}

/**
 * Pins its children to the bottom of the screen, stacked upwards: the first child sits
 * at the very bottom and the next ones go above it. It covers the whole viewport but
 * lets clicks through everywhere except on its children.
 *
 * It can live inside a `<form>`, so a submit button placed here still submits it.
 *
 * @example
 * <BottomActions>
 *     <Button label="Sign Up" style="secondary" />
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

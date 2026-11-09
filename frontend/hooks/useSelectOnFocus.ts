import { type FocusEvent, type MouseEvent, useRef } from "react";

/**
 * Hook that gives handlers that select the whole text of an input when it's focused, so it can be replaced
 * right away. Shared by every field.
 *
 * A click that focuses the input would put the caret where it was clicked, undoing the
 * selection: its mouseup is cancelled. Later clicks move the caret as usual.
 *
 * @example
 * const selectOnFocus = useSelectOnFocus();
 * <input {...selectOnFocus} />
 */
export function useSelectOnFocus() {
    const focusingClick = useRef(false);

    return {
        onFocus: (e: FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
        onMouseDown: (e: MouseEvent<HTMLInputElement>) => { focusingClick.current = document.activeElement !== e.currentTarget; },
        onMouseUp: (e: MouseEvent<HTMLInputElement>) => {
            if (focusingClick.current) e.preventDefault();
            focusingClick.current = false;
        },
    };
}

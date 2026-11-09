"use client";

import { createContext, useContext } from "react";

/**
 * What the content of a `Sheet` can do.
 */
export interface SheetControls {

    /**
     * Slides the sheet away, then calls its `onClose`.
     */
    close: () => void;
}

/** Shares a `Sheet`'s controls with its content, see `useSheet`. */
export const SheetContext = createContext<SheetControls | null>(null);

/**
 * Hook that gives the controls of the `Sheet` it's used in, e.g. to close it once a form inside is saved.
 *
 * @example
 * const { close } = useSheet();
 */
export function useSheet(): SheetControls {
    const sheet = useContext(SheetContext);
    if (!sheet) throw new Error("useSheet must be used inside a Sheet");
    return sheet;
}

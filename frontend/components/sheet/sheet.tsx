'use client';

import { AnimationEvent, createContext, MouseEvent, ReactNode, useContext, useEffect, useId, useRef, useState } from "react";
import { Typography } from "../typography";
import "./sheet.css";

/** What the content of a `Sheet` can do. */
interface SheetControls {

    /** Slides the sheet away, then calls its `onClose`. */
    close: () => void;
}

const SheetContext = createContext<SheetControls | null>(null);

/**
 * Controls of the `Sheet` it's used in, e.g. to close it once a form inside is saved.
 *
 * @example
 * const { close } = useSheet();
 */
export function useSheet(): SheetControls {
    const sheet = useContext(SheetContext);
    if (!sheet) throw new Error("useSheet must be used inside a Sheet");
    return sheet;
}

/**
 * Props of `Sheet`.
 */
export interface SheetProps {

    /** Centered at its top, e.g. `"Edit Date"`. */
    title: string;

    /** What it shows. Inside it, `useSheet` closes it. */
    children: ReactNode;

    /**
     * Called once it has slid away: after `useSheet().close()`, Escape, or a press on the
     * dimmed page. Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * Panel that slides up from the bottom edge over a dimmed page, for a task that doesn't need
 * a page of its own (e.g. editing an item of a list). It's a modal dialog: the page behind
 * can't be used and the focus stays inside until it closes.
 *
 * Render it when it should open, and stop rendering it in `onClose`.
 *
 * @example
 * {editing && <Sheet title="Edit Date" onClose={() => setEditing(null)}>
 *     <DateForm date={editing} onSave={save} />
 * </Sheet>}
 */
export function Sheet({ title, children, onClose }: SheetProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    // Sliding away: `onClose` is called once it's out of sight
    const [closing, setClosing] = useState(false);

    // The native modal dialog blocks the page behind it and keeps the focus inside
    useEffect(() => {
        if (dialog.current && !dialog.current.open) dialog.current.showModal();
    }, []);

    const close = () => setClosing(true);

    /** A press outside the panel lands on the dialog itself, which is its backdrop. */
    function onClick(e: MouseEvent<HTMLDialogElement>) {
        if (e.target === e.currentTarget) close();
    }

    // Also fires for the animations of the content and the backdrop, only its own exit counts
    function onAnimationEnd(e: AnimationEvent) {
        if (e.animationName === "backstage-sheet-out") onClose();
    }

    return <dialog
        ref={dialog}
        className="backstage-sheet"
        aria-labelledby={titleId}
        data-closing={closing || undefined}
        // Escape slides it away too, instead of hiding it at once
        onCancel={e => {
            e.preventDefault();
            close();
        }}
        onClick={onClick}
        onAnimationEnd={onAnimationEnd}
    >
        <div className="backstage-sheet-panel">
            <Typography variant="label" bold align="center" as="h2" id={titleId}>{title}</Typography>
            <SheetContext.Provider value={{ close }}>
                {children}
            </SheetContext.Provider>
        </div>
    </dialog>;
}

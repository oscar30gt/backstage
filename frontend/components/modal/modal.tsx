'use client';

import { ReactNode, useEffect, useId, useRef } from "react";
import "./modal.css";

/**
 * Props of `Modal`.
 */
export interface ModalProps {

    /** Whether it's shown. */
    open: boolean;

    /** Called when the user closes it (Escape, a press outside, or the parent's own buttons). Set `open` to `false` in it. */
    onClose: () => void;

    /** Heading of the panel, also its accessible name. */
    title: string;

    /** Content under the title. It's only rendered while open, so forms inside start empty every time. */
    children: ReactNode;
}

/**
 * Panel anchored to the top of the screen over a dimmed page, for confirmations and short forms.
 * Built on the native `<dialog>`, which blocks the page behind it, keeps the focus inside and
 * closes with Escape.
 *
 * @example
 * <Modal open={open} onClose={() => setOpen(false)} title="Report @oscarg">
 *     <Button label="Cancel" style="secondary" onClick={() => setOpen(false)} />
 * </Modal>
 */
export function Modal({ open, onClose, title, children }: ModalProps) {

    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return <dialog
        ref={dialogRef}
        className="backstage-modal"
        aria-labelledby={titleId}
        // Also fires on Escape, and when closed from the effect above (harmless: it just sets `open` to false again)
        onClose={onClose}
        // The dialog itself is only hit by presses on the dimmed backdrop: the panel is the inner div
        onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
        {open && <div className="content">
            <h2 id={titleId}>{title}</h2>
            {children}
        </div>}
    </dialog>;
}
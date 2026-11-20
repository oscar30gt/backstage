"use client";

import "./sheet.css";

import {
    type AnimationEvent,
    type CSSProperties,
    type MouseEvent,
    type PointerEvent,
    type ReactNode,
    type RefObject,
    useEffect,
    useId,
    useRef,
    useState,
} from "react";

import { Typography } from "@/components/typography";
import { DESKTOP_QUERY } from "@/hooks/useIsDesktop";
import { useScrollLock } from "@/hooks/useScrollLock";

import { SheetContext } from "./sheetContext";

// ---- Sizes ----

/** Heights a sheet can have, as a fraction of the screen's. */
const SIZES = { medium: 0.5, large: 0.9 };

/** A height of `SIZES`. */
type SheetSize = keyof typeof SIZES;

/** Pixels below medium a sheet has to be dragged to close. */
const CLOSE_DISTANCE = 120;

/** Speed of a flick (pixels per millisecond) that moves to the next size or closes, however short. */
const FLICK_SPEED = 0.5;

// ---- Dragging ----

/**
 * Hook that lets a resizable sheet be dragged by its header: up to large, down to medium, and further
 * down to close. While dragging, the panel follows the finger (styled straight on it, without
 * re-rendering); on release it settles at the nearest size, helped by the flick's speed. How far
 * it's moved down is set on the dialog as `--backstage-sheet-drag`, for a `footer` to move along.
 * Not on desktop, where the sheet comes from the side and is always as tall as the screen.
 *
 * @param dialog the sheet's `<dialog>`, as tall as the screen.
 * @param panel the panel that moves.
 * @param size current size of the sheet.
 * @param onSize called with the size it settles at.
 * @param onClose called when it's dragged away.
 * @returns the pointer handlers of the header.
 */
function useSheetDrag(
    dialog: RefObject<HTMLDialogElement | null>,
    panel: RefObject<HTMLDivElement | null>,
    size: SheetSize,
    onSize: (size: SheetSize) => void,
    onClose: () => void,
) {

    // Where the drag started, and the last move, for its speed
    const drag = useRef<{ startY: number; lastY: number; lastTime: number; speed: number } | null>(null);

    /** Heights of the sizes and how far below medium it is, `dy` pixels away from where it started. */
    function measure(dy: number) {
        const screen = dialog.current?.clientHeight ?? window.innerHeight;
        const medium = SIZES.medium * screen;
        const large = SIZES.large * screen;
        const height = SIZES[size] * screen - dy;
        return { medium, large, height, below: Math.max(0, medium - height) };
    }

    /** Puts the panel where the finger is: taller or shorter between the sizes, moved down under medium. */
    function follow(dy: number) {
        const element = panel.current;
        if (!element) return;
        const { medium, large, height, below } = measure(dy);
        element.style.height = `${Math.min(large, Math.max(medium, height))}px`;
        element.style.transform = below ? `translateY(${below}px)` : "";
        dialog.current?.style.setProperty("--backstage-sheet-drag", `${below}px`);
    }

    function onPointerDown(e: PointerEvent<HTMLElement>) {
        if (window.matchMedia(DESKTOP_QUERY).matches) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startY: e.clientY, lastY: e.clientY, lastTime: e.timeStamp, speed: 0 };
        dialog.current?.setAttribute("data-dragging", "");
    }

    function onPointerMove(e: PointerEvent<HTMLElement>) {
        const current = drag.current;
        if (!current) return;
        const elapsed = e.timeStamp - current.lastTime;
        if (elapsed > 0) current.speed = (e.clientY - current.lastY) / elapsed;
        current.lastY = e.clientY;
        current.lastTime = e.timeStamp;
        follow(e.clientY - current.startY);
    }

    function onPointerUp(e: PointerEvent<HTMLElement>) {
        const current = drag.current;
        if (!current) return;
        drag.current = null;

        const element = panel.current;
        dialog.current?.removeAttribute("data-dragging");
        const { medium, large, height, below } = measure(e.clientY - current.startY);
        const flickDown = current.speed > FLICK_SPEED;
        const flickUp = current.speed < -FLICK_SPEED;

        // Closed from where it is: the panel slides away from there
        if (below > CLOSE_DISTANCE || (flickDown && height <= medium + 1)) return onClose();

        // Back to the sizes' own heights, animated from where it is
        element?.style.removeProperty("height");
        element?.style.removeProperty("transform");
        dialog.current?.style.removeProperty("--backstage-sheet-drag");
        const next = flickUp ? "large" : flickDown ? "medium" : height > (medium + large) / 2 ? "large" : "medium";
        onSize(next);
    }

    return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp };
}

// ---- Sheet ----

/**
 * Props for the `Sheet` component.
 */
export interface SheetProps {

    /**
     * Centered at its top, e.g. `"Edit Date"`.
     */
    title: string;

    /**
     * What it shows, scrolling inside the sheet when it doesn't fit. Inside it, `useSheet`
     * closes it.
     */
    children: ReactNode;

    /**
     * Shown over the sheet, outside its scrolling content, e.g. a field fixed at the bottom of the
     * screen. It places itself (`position: fixed`), and should add `var(--backstage-sheet-drag, 0px)` to its
     * `top` to move down along with the sheet while it's dragged.
     */
    footer?: ReactNode;

    /**
     * Shows a handle on top: the sheet opens at large height (most of the screen) and can be
     * dragged down to a medium one, back, or further down to close it, and its content scrolls inside. Defaults to `false`: it's as
     * tall as its content, which doesn't scroll, so keep it short (e.g. a small form).
     *
     * On desktop it changes nothing: every sheet is as tall as the screen, and scrolls.
     */
    resizable?: boolean;

    /**
     * Called once it has slid away: after `useSheet().close()`, Escape, a press on the
     * page behind, or dragging it down. Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * Panel that slides up from the bottom edge over a darkened page, for a task that doesn't need
 * a page of its own (e.g. editing an item of a list). It's a modal dialog: the page behind is
 * hidden, can't be used or scrolled, and the focus stays inside until it closes.
 *
 * It's as tall as its content, or with `resizable`, medium (half the screen) or large (most of it).
 * On desktop it slides in from the right edge instead, as tall as the screen.
 *
 * Render it when it should open, and stop rendering it in `onClose`.
 *
 * @example
 * {editing && <Sheet title="Edit Date" onClose={() => setEditing(null)}>
 *     <DateForm date={editing} onSave={save} />
 * </Sheet>}
 * {commenting && <Sheet title="Post Comments" resizable onClose={() => setCommenting(false)}>
 *     <Comments post={post} />
 * </Sheet>}
 */
export function Sheet({ title, children, footer, resizable = false, onClose }: SheetProps) {

    const dialog = useRef<HTMLDialogElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const [size, setSize] = useState<SheetSize>("large");
    // Sliding away: `onClose` is called once it's out of sight
    const [closing, setClosing] = useState(false);

    useScrollLock();

    // The native modal dialog blocks the page behind it and keeps the focus inside
    useEffect(() => {
        const element = dialog.current;
        if (!element || element.open) return;
        // Focuses the sheet itself instead of its first field, so the keyboard doesn't pop up.
        // Set here because React never renders `autoFocus` as an attribute
        element.setAttribute("autofocus", "");
        element.showModal();
    }, []);

    const close = () => setClosing(true);
    const dragHandlers = useSheetDrag(dialog, panel, size, setSize, close);

    /** A press outside the panel lands on the dialog itself, which is its backdrop. */
    function onClick(e: MouseEvent<HTMLDialogElement>) {
        if (e.target === e.currentTarget) close();
    }

    // Also fires for the animations of the content and the backdrop, only its own exit counts
    function onAnimationEnd(e: AnimationEvent) {
        if (e.animationName === "backstage-sheet-out") onClose();
    }

    // Of the whole screen's height, as the dialog is: the panel is fixed, so a % would be of the visible part
    const sizes = { "--backstage-sheet-medium": `${SIZES.medium * 100}lvh`, "--backstage-sheet-large": `${SIZES.large * 100}lvh` } as CSSProperties;

    return (
        <dialog
            ref={dialog}
            className="backstage-sheet"
            tabIndex={-1}
            aria-labelledby={titleId}
            data-closing={closing || undefined}
            style={sizes}
            // Escape slides it away too, instead of hiding it at once
            onCancel={(e) => {
                e.preventDefault();
                close();
            }}
            onClick={onClick}
            onAnimationEnd={onAnimationEnd}
        >
            <div ref={panel} className="sheet-panel" data-size={resizable ? size : "content"}>
                <div className="sheet-header" data-resizable={resizable || undefined} {...resizable && dragHandlers}>
                    {resizable && <span className="sheet-handle" aria-hidden="true" />}
                    <Typography variant="label" bold align="center" as="h2" id={titleId}>{title}</Typography>
                </div>
                <div className="sheet-content">
                    <SheetContext.Provider value={{ close }}>
                        {children}
                    </SheetContext.Provider>
                </div>
            </div>
            <SheetContext.Provider value={{ close }}>
                {footer}
            </SheetContext.Provider>
        </dialog>
    );
}

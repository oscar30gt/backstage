'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import "./toast.css";

/** Look of a toast: neutral, green or red. */
export type ToastLevel = "info" | "success" | "error";

/** Options of a toast. */
export interface ToastOptions {

    /** Defaults to `"info"`. */
    level?: ToastLevel;

    /** Hugeicons icon (stroke rounded) shown before the message, e.g. `"checkmark-circle-02"`. */
    icon?: string;

    /** How long it stays, in milliseconds. Defaults to 3500. */
    durationMs?: number;
}

/** What `useToast` returns: shows a message, replacing the one on screen if there is one. */
export type ShowToast = (message: string, options?: ToastOptions) => void;

interface ToastState {
    id: number;
    message: string;
    level: ToastLevel;
    icon?: string;
}

const ToastContext = createContext<ShowToast | null>(null);

/**
 * Keeps the toast on screen and draws it at the top. Mount it once, in the root layout.
 */
export function ToastProvider({ children }: { children: ReactNode }) {

    const [toast, setToast] = useState<ToastState | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(null);
    const lastId = useRef(0);

    const show = useCallback<ShowToast>((message, { level = "info", icon, durationMs = 3500 } = {}) => {
        clearTimeout(timer.current);
        // A new id remounts the toast, so it plays its entrance again even if one was showing
        setToast({ id: ++lastId.current, message, level, icon });
        timer.current = setTimeout(() => setToast(null), durationMs);
    }, []);

    useEffect(() => () => clearTimeout(timer.current), []);

    return <ToastContext value={show}>
        {children}
        {/* Always in the page, so screen readers announce what appears inside it */}
        <div className="backstage-toast-region" role="status" aria-live="polite">
            {toast && <div key={toast.id} className="backstage-toast" data-level={toast.level}>
                {toast.icon && <i className={`hgi hgi-stroke hgi-rounded hgi-${toast.icon}`} aria-hidden="true" />}
                <span>{toast.message}</span>
            </div>}
        </div>
    </ToastContext>;
}

/**
 * Function that shows a toast. Needs a `ToastProvider` above.
 *
 * @example
 * const toast = useToast();
 * toast("Link copied", { level: "success", icon: "checkmark-circle-02" });
 */
export function useToast(): ShowToast {
    const show = useContext(ToastContext);
    if (!show) throw new Error("useToast must be inside a ToastProvider");
    return show;
}
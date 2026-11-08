"use client";

import { ReactNode, useEffect, useRef } from "react";
import { useNavigation } from "../../../../../components/navigation/navigationContext";

/**
 * Props of `RequireStep`.
 */
export interface RequireStepProps {

    /**
     * Whether the earlier steps are filled.
     */
    ready: boolean;

    /**
     * The step, shown once it's ready.
     */
    children: ReactNode;
}

/**
 * Shows a step only when the earlier ones are filled, going back otherwise. The form isn't kept
 * on reloads, so reloading on e.g. `?page=dates` goes back to the first step.
 *
 * @example
 * <RequireStep ready={!detailsError(details)}><DatesStep ... /></RequireStep>
 */
export function RequireStep({ ready, children }: RequireStepProps) {

    const { back } = useNavigation();
    // Once: the page stays a moment while it slides out
    const left = useRef(false);

    useEffect(() => {
        if (ready || left.current) return;
        left.current = true;
        back();
    }, [ready, back]);

    return ready ? children : null;
}

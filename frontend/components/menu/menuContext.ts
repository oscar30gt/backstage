"use client";

import { createContext, type RefObject, useContext } from "react";

/**
 * What `Menu.Root` shares with its parts.
 */
export interface MenuState {

    /**
     * Whether the content is shown.
     */
    open: boolean;

    /**
     * Opens or closes it, leaving the focus where it is.
     */
    setOpen: (open: boolean) => void;

    /**
     * Closes it and gives the focus back to the trigger.
     */
    close: () => void;

    /**
     * The trigger's element, to give the focus back to it.
     */
    triggerRef: RefObject<HTMLElement | null>;

    /**
     * Id of the trigger, that names the content for assistive tech.
     */
    triggerId: string;

    /**
     * Id of the content, that the trigger points to for assistive tech.
     */
    contentId: string;
}

/** Shares the state of a `Menu.Root` with its parts, see `useMenu`. */
export const MenuContext = createContext<MenuState | null>(null);

/**
 * Hook that gives the state of the surrounding `Menu.Root`. Throws when there's none, naming the `part` that needed it.
 */
export function useMenu(part: string): MenuState {
    const menu = useContext(MenuContext);
    if (!menu) throw new Error(`${part} must be inside a Menu.Root`);
    return menu;
}

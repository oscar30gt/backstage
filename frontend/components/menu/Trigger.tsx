"use client";

import {
    Children,
    cloneElement,
    type HTMLAttributes,
    type MouseEvent,
    type ReactElement,
    type Ref,
    useEffect,
} from "react";

import { useMenu } from "./menuContext";

/** Props `Menu.Trigger` reads from its child before adding its own. */
interface TriggerChildProps extends HTMLAttributes<HTMLElement> {
    ref?: Ref<HTMLElement>;
}

/**
 * Props for the `Menu.Trigger` component.
 */
export interface MenuTriggerProps {

    /**
     * A single element the trigger adds its handlers and attributes to: an HTML element
     * (e.g. `<button>`), or a component that passes its props and `ref` on to one (e.g. `IconButton`).
     */
    children: ReactElement<TriggerChildProps>;
}

/**
 * Makes its child open and close the menu. It renders no element of its own: it adds to the
 * child a click handler, a ref, an `id` (replacing the child's) and the ARIA attributes
 * that tell it opens a menu. The child's own `onClick` and `ref` still work, and calling
 * `event.preventDefault()` in that `onClick` keeps the menu from toggling.
 *
 * The child should be focusable and clickable from the keyboard, so a button is the usual
 * pick. While open it gets `aria-expanded="true"`, which can be used to style it.
 */
export function MenuTrigger({ children }: MenuTriggerProps) {

    const { open, setOpen, triggerRef, triggerId, contentId } = useMenu("Menu.Trigger");

    // A component that doesn't pass the ref on leaves it empty: the menu couldn't tell clicks on it
    // from outside ones, nor give it the focus back
    useEffect(() => {
        if (!triggerRef.current) console.error("Menu.Trigger: its child must pass its props and ref on to an HTML element");
    }, [triggerRef]);

    const child = Children.only(children);
    const { onClick, ref } = child.props;

    return cloneElement(child, {
        id: triggerId,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? contentId : undefined,
        // Keeps the child's own ref working alongside the menu's
        ref(node: HTMLElement | null) {
            triggerRef.current = node;
            if (typeof ref === "function") ref(node);
            else if (ref) ref.current = node;
        },
        onClick(event: MouseEvent<HTMLElement>) {
            onClick?.(event);
            if (!event.defaultPrevented) setOpen(!open);
        },
    });
}

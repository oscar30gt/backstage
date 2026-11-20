"use client";

import "./notification.css";

import { type AnimationEvent, type ReactNode, useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/buttons";
import { Icon, type IconShape } from "@/components/icon";
import { Typography } from "@/components/typography";

/**
 * A button of a `Notification`.
 */
export interface NotificationButton {

    /**
     * Text shown inside it.
     */
    label: string;

    /**
     * `"primary"` is solid, `"secondary"` is grey, as in `Button`. Defaults to `"primary"`.
     */
    variant?: "primary" | "secondary";

    /**
     * Called when pressed, right before the notification closes.
     */
    onClick?: () => void;
}

/**
 * Props for the `Notification` component.
 */
export interface NotificationProps {

    /**
     * Message shown.
     */
    label: string;

    /**
     * Icon shown before the message, e.g. `UnavailableIcon`.
     */
    icon?: IconShape;

    /**
     * Shown between the message and the buttons, e.g. a field to fill before confirming.
     */
    children?: ReactNode;

    /**
     * Paints it red, for errors and things that can't be undone. It also stays longer.
     */
    destructive?: boolean;

    /**
     * Buttons under the message. Two go side by side, any other number one under another.
     */
    buttons?: NotificationButton[];

    /**
     * Dims and blocks the page, and doesn't close until one of its `buttons` is pressed.
     * Ignored without buttons, since it couldn't be closed.
     */
    modal?: boolean;

    /**
     * Called once it has slid away, after a button is pressed or, unless it's modal, after 3.5s
     * (8s if destructive). Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * Panel hanging from the top edge with a message, optional content under it (`children`) and
 * optional buttons at the bottom. It replaces toasts (just a message, it goes away on its own)
 * and modals (`modal`, it waits for a button).
 *
 * @example
 * {blocked && <Notification
 *     label="@user123 has been blocked"
 *     icon={UnavailableIcon}
 *     destructive
 *     onClose={() => setBlocked(false)}
 * />}
 *
 * {confirming && <Notification
 *     label="Are you sure you want to log out?"
 *     modal
 *     buttons={[{ label: "Cancel", variant: "secondary" }, { label: "Log Out", onClick: logOut }]}
 *     onClose={() => setConfirming(false)}
 * />}
 *
 * {deleting && <Notification
 *     label="Type your username to delete your account"
 *     destructive
 *     modal
 *     buttons={[{ label: "Cancel", variant: "secondary" }, { label: "Delete", onClick: deleteAccount }]}
 *     onClose={() => setDeleting(false)}
 * >
 *     <Textfield label="" placeholder="Username" value={typed} onChange={setTyped} />
 * </Notification>}
 */
export function Notification({ label, icon, children, destructive = false, buttons = [], modal = false, onClose }: NotificationProps) {

    const isModal = modal && buttons.length > 0;
    const dialogRef = useRef<HTMLDialogElement>(null);
    const labelId = useId();
    // Sliding away: `onClose` is called once it's out of sight
    const [closing, setClosing] = useState(false);

    // Non-modal ones go away on their own
    useEffect(() => {
        if (isModal) return;
        const timer = setTimeout(() => setClosing(true), destructive ? 8000 : 3500);
        return () => clearTimeout(timer);
    }, [isModal, destructive]);

    // The native modal dialog blocks the page behind it and keeps the focus inside. It focuses
    // its first button on its own, so the focus is moved to the panel: no button shows as focused
    // until the user tabs to it
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!isModal || !dialog || dialog.open) return;
        dialog.showModal();
        dialog.focus();
    }, [isModal]);

    function press(button: NotificationButton) {
        if (closing) return;
        button.onClick?.();
        setClosing(true);
    }

    // Also fires for the backdrop's fade, so only its own exit counts
    function animationEnd(event: AnimationEvent) {
        if (event.animationName === "backstage-notification-out") onClose();
    }

    const content = <>
        <div className="notification-label">
            {icon && <Icon icon={icon} />}
            <Typography variant="label" id={labelId}>{label}</Typography>
        </div>
        {children !== undefined && <div className="notification-content">{children}</div>}
        {buttons.length > 0 && <div className="notification-buttons" data-layout={buttons.length === 2 ? "row" : "column"}>
            {buttons.map((button, index) => <Button
                key={index}
                size="large"
                label={button.label}
                variant={button.variant ?? "primary"}
                fill
                onClick={() => press(button)}
            />)}
        </div>}
    </>;

    const attributes = {
        className: "backstage-notification",
        "data-destructive": destructive || undefined,
        "data-closing": closing || undefined,
        onAnimationEnd: animationEnd,
    };

    if (isModal) return <dialog
        ref={dialogRef}
        aria-labelledby={labelId}
        // Only a button closes it: not Escape, nor a press on the dimmed page
        closedby="none"
        // Lets it take the focus when it opens, without being reachable with Tab
        tabIndex={-1}
        onCancel={(event) => event.preventDefault()}
        {...attributes}
    >
        {content}
    </dialog>;

    return (
        <div role={destructive ? "alert" : "status"} {...attributes}>
            {content}
        </div>
    );
}

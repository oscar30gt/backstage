"use client";

import "../textfield/textfield.css";
import "./select.css";

import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import { Icon } from "@/components/icon";

import { type FieldOption, OptionList } from "../option-list/OptionList";
import { TextfieldLabel } from "../textfield/TextfieldLabel";

/**
 * Props for the `Select` component.
 */
export interface SelectProps {

    /**
     * See `TextfieldProps`: name of the field, floating above it once it has a value.
     */
    label?: string;

    /**
     * See `TextfieldProps`: hint shown inside it while it's empty.
     */
    placeholder?: string;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;

    /**
     * Stops the user from changing it.
     */
    disabled?: boolean;

    /**
     * Options offered, top to bottom.
     */
    options: FieldOption[];

    /**
     * `value` of the picked option, or `null` for none.
     */
    value: string | null;

    /**
     * Called with the picked option's `value`.
     */
    onChange: (value: string) => void;
}

/**
 * Field to pick one of a few fixed options. It looks like a `Combobox`, but it's a button, not
 * an input: pressing it opens the options and the keyboard never shows up. They close on a
 * press outside.
 *
 * From the keyboard, the arrows open it and move through the options, Enter or Space picks
 * one and Escape closes it.
 *
 * @example
 * <Select placeholder="Age rating" value={rating} onChange={setRating}
 *     options={[{ value: "0", label: "All ages" }, { value: "18", label: "18+" }]} />
 */
export function Select({ label, placeholder = "", className = "", disabled = false, options, value, onChange }: SelectProps) {

    const id = useId();
    const listId = `${id}-options`;
    const rootRef = useRef<HTMLDivElement>(null);

    const selected = options.find((option) => option.value === value) ?? null;
    const [open, setOpen] = useState(false);
    // Option highlighted with the arrows
    const [active, setActive] = useState(0);
    const expanded = open && !disabled;

    // While open, close on any press outside. Safari doesn't focus buttons when they're
    // pressed, so a blur alone wouldn't catch it
    useEffect(() => {
        if (!expanded) return;

        function onPointerDown(event: PointerEvent) {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        }
        document.addEventListener("pointerdown", onPointerDown);
        return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [expanded]);

    /** Opens it, highlighting the picked option. */
    function show() {
        setActive(Math.max(0, options.findIndex((option) => option.value === value)));
        setOpen(true);
    }

    function pick(option: FieldOption) {
        onChange(option.value);
        setOpen(false);
    }

    function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
        const moves: Record<string, number> = {
            ArrowDown: (active + 1) % options.length,
            ArrowUp: (active - 1 + options.length) % options.length,
            Home: 0,
            End: options.length - 1,
        };

        if (e.key in moves) {
            e.preventDefault();
            if (!expanded) show();
            else setActive(moves[e.key]);
        } else if ((e.key === "Enter" || e.key === " ") && expanded && options[active]) {
            // Picks instead of the button's own click, which would open it again
            e.preventDefault();
            pick(options[active]);
        } else if (e.key === "Escape" && expanded) {
            e.preventDefault();
            setOpen(false);
        } else if (e.key === "Tab") {
            // Lets the focus move on as usual
            setOpen(false);
        }
    }

    return (
        <div
            ref={rootRef}
            className={`backstage-textfield backstage-select ${className}`.trim()}
            data-filled={!!selected || undefined}
            data-open={expanded || undefined}
            data-placeholder-only={label === "" || undefined}
        >
            <button
                id={id}
                type="button"
                className="select-trigger"
                role="combobox"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={expanded}
                aria-controls={listId}
                aria-activedescendant={expanded && options[active] ? `${listId}-${active}` : undefined}
                onClick={() => expanded ? setOpen(false) : show()}
                onKeyDown={onKeyDown}
                onBlur={() => setOpen(false)}
            >
                {selected?.label}
            </button>

            <TextfieldLabel htmlFor={id} label={label} placeholder={placeholder} />

            <span className="textfield-chevron" aria-hidden="true">
                <Icon icon={ArrowDown01Icon} size="s" />
            </span>

            {expanded && <OptionList
                id={listId}
                options={options}
                value={value}
                active={active}
                onPick={pick}
                onActivate={setActive}
            />}
        </div>
    );
}

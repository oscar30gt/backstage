"use client";

import { KeyboardEvent, useId, useRef, useState } from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { useSelectOnFocus } from "../../hooks/useSelectOnFocus";
import { Icon } from "../icon/icon";
import { Typography } from "../typography/typography";
import { TextfieldLabel } from "./textfieldLabel";
import "./textfield.css";
import "./combobox.css";

/**
 * An option of a `Combobox`.
 */
export interface ComboboxOption {

    /**
     * What's given to `onChange` when it's picked. Unique among the options.
     */
    value: string;

    /**
     * Text shown, and matched against what's typed.
     */
    label: string;
}

/**
 * Props of `Combobox`.
 */
export interface ComboboxProps {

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
     * Stops the user from editing it.
     */
    disabled?: boolean;

    // ---- Options ----

    /**
     * Options offered. Without `onSearch`, they're filtered by what's typed. With it, they're
     * shown as they are: the parent gives the ones matching the search. The picked one must
     * stay among them, its label is what the field shows.
     */
    options: ComboboxOption[];

    /**
     * `value` of the picked option, or `null` for none.
     */
    value: string | null;

    /**
     * Called with the picked option's `value`.
     */
    onChange: (value: string) => void;

    /**
     * Called with the text on every change, for options that are looked up elsewhere (e.g. an API).
     */
    onSearch?: (text: string) => void;

    /**
     * Shows that options are being looked up, e.g. while `onSearch`'s results load.
     */
    loading?: boolean;

    /**
     * Shown in the list when no option matches. Defaults to `"No results"`.
     */
    emptyText?: string;
}

/** Whether `label` matches what's typed: it contains it, ignoring case and accents. */
function matches(label: string, text: string) {
    const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    return normalize(label).includes(normalize(text.trim()));
}

/**
 * Field to pick one of a list of options, looking like a `Textfield` with a chevron at the end.
 * Typing shows the options that match, and the chevron shows them all. Only options can be
 * picked: leaving it with a text that isn't one puts the picked option back (unless the text
 * is exactly one of them).
 *
 * Arrows move through the options, Enter picks one and Escape closes the list.
 *
 * @example
 * <Combobox placeholder="Genre" value={genre} onChange={setGenre}
 *     options={GENRES.map((name) => ({ value: name.toLowerCase(), label: name }))} />
 * <Combobox placeholder="Venue" value={venueId} onChange={pickVenue}
 *     options={results} onSearch={search} loading={searching} />
 */
export function Combobox({
    label,
    placeholder = "",
    className = "",
    disabled = false,
    options,
    value,
    onChange,
    onSearch,
    loading = false,
    emptyText = "No results",
}: ComboboxProps) {

    const id = useId();
    const listId = `${id}-options`;
    const selectOnFocus = useSelectOnFocus();
    const input = useRef<HTMLInputElement>(null);

    const selected = options.find((option) => option.value === value) ?? null;
    // What's typed, while the user is editing it. `null` shows the picked option's label
    const [text, setText] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    // Option highlighted with the arrows
    const [active, setActive] = useState(0);

    // A typed text filters the options, unless the parent already did. The chevron shows them all
    const shown = text === null || onSearch ? options : options.filter((option) => matches(option.label, text));
    const inputText = text ?? selected?.label ?? "";
    const expanded = open && !disabled;

    function pick(option: ComboboxOption) {
        onChange(option.value);
        setText(null);
        setOpen(false);
    }

    function type(next: string) {
        setText(next);
        setActive(0);
        setOpen(true);
        onSearch?.(next);
    }

    /** Leaving it: a text that is exactly an option picks it, any other puts the picked one back. */
    function leave() {
        const exact = text !== null && options.find((option) => option.label.toLowerCase() === text.trim().toLowerCase());
        if (exact && exact.value !== value) onChange(exact.value);
        setText(null);
        setOpen(false);
    }

    function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (!expanded) setOpen(true);
            else if (shown.length) setActive((current) => (current + (e.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
        } else if (e.key === "Enter" && expanded && shown[active]) {
            // Picks instead of submitting the form
            e.preventDefault();
            pick(shown[active]);
        } else if (e.key === "Escape" && expanded) {
            e.preventDefault();
            setOpen(false);
        }
    }

    return <div
        className={`backstage-textfield backstage-combobox ${className}`.trim()}
        data-filled={inputText ? "" : undefined}
        data-open={expanded || undefined}
        data-placeholder-only={label === "" ? "" : undefined}
    >
        <input
            ref={input}
            id={id}
            type="text"
            role="combobox"
            autoComplete="off"
            placeholder="" // Needed for (:placeholder-shown) to work
            disabled={disabled}
            value={inputText}
            aria-expanded={expanded}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={expanded && shown[active] ? `${listId}-${active}` : undefined}
            onChange={(e) => type(e.target.value)}
            onKeyDown={onKeyDown}
            onBlur={leave}
            {...selectOnFocus}
        />

        <TextfieldLabel htmlFor={id} label={label} placeholder={placeholder} />

        {/* Not focusable: the arrows open the list from the input. It keeps the focus in the input */}
        <button
            type="button"
            className="combobox-toggle"
            tabIndex={-1}
            aria-label={expanded ? "Hide options" : "Show options"}
            disabled={disabled}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
                setText(null);
                setActive(Math.max(0, options.findIndex((option) => option.value === value)));
                setOpen(!expanded);
                input.current?.focus();
            }}
        >
            <Icon icon={ArrowDown01Icon} size="s" />
        </button>

        {expanded && <ul className="combobox-options backstage-glass" id={listId} role="listbox">
            {shown.map((option, index) => <li
                key={option.value}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={option.value === value}
                data-active={index === active || undefined}
                // Before the input's blur, which would close the list first
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(option)}
                onMouseEnter={() => setActive(index)}
            >
                <Typography variant="label">{option.label}</Typography>
            </li>)}
            {shown.length === 0 && <li className="combobox-empty" aria-live="polite">
                <Typography variant="caption">{loading ? "Searching..." : emptyText}</Typography>
            </li>}
        </ul>}
    </div>;
}

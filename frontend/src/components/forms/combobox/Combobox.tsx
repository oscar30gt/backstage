"use client";

import "../textfield/textfield.css";
import "./combobox.css";

import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { type KeyboardEvent, useId, useState } from "react";

import { Icon } from "@/components/icon";
import { useSelectOnFocus } from "@/hooks/useSelectOnFocus";

import { type FieldOption, OptionList } from "../option-list/OptionList";
import { TextfieldLabel } from "../textfield/TextfieldLabel";

/**
 * Props for the `Combobox` component.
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
     * stay among them, its label is what the field shows, unless `valueLabel` gives it.
     */
    options: FieldOption[];

    /**
     * `value` of the picked option, or `null` for none.
     */
    value: string | null;

    /**
     * Label of the picked option, for when it may not be among `options` (e.g. once something
     * else is searched).
     */
    valueLabel?: string;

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
 * Field to pick one of a list of options by typing, looking like a `Textfield` with a chevron
 * at the end (just decoration). The options that match show up as the user types. Only options
 * can be picked: leaving it with a text that isn't one puts the picked option back (unless the
 * text is exactly one of them). For a few fixed options that don't need typing, see `Select`.
 *
 * Arrows move through the options, Enter picks one and Escape closes the list.
 *
 * @example
 * <Combobox placeholder="Genre" value={genre} onChange={setGenre}
 *     options={GENRES.map((genre) => ({ value: genre, label: genre }))} />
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
    valueLabel,
    onChange,
    onSearch,
    loading = false,
    emptyText = "No results",
}: ComboboxProps) {

    const id = useId();
    const listId = `${id}-options`;
    const selectOnFocus = useSelectOnFocus();

    const selected = options.find((option) => option.value === value) ?? null;
    // What's typed, while the user is editing it. `null` shows the picked option's label
    const [text, setText] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    // Option highlighted with the arrows
    const [active, setActive] = useState(0);

    // Filtered by what's typed, unless the parent already did
    const shown = text === null || onSearch ? options : options.filter((option) => matches(option.label, text));
    const inputText = text ?? selected?.label ?? valueLabel ?? "";
    // Only while something is typed
    const expanded = open && !disabled && !!text?.trim();

    function pick(option: FieldOption) {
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
            // Opens it again after Escape, if something is typed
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

    return (
        <div
            className={`backstage-textfield backstage-combobox ${className}`.trim()}
            data-filled={!!inputText || undefined}
            data-open={expanded || undefined}
            data-placeholder-only={label === "" || undefined}
        >
            <input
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

            <span className="textfield-chevron" aria-hidden="true">
                <Icon icon={ArrowDown01Icon} size="s" />
            </span>

            {expanded && <OptionList
                id={listId}
                options={shown}
                value={value}
                active={active}
                onPick={pick}
                onActivate={setActive}
                emptyText={loading ? "Searching..." : emptyText}
            />}
        </div>
    );
}

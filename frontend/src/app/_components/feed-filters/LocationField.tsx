"use client";

import { Location01Icon } from "@hugeicons/core-free-icons";
import { type KeyboardEvent, useState } from "react";

import { FormError } from "@/components/forms";
import { Icon } from "@/components/icon";
import { errorMessage } from "@/lib/errors";
import { currentPosition, findPlace, type GeoPoint } from "@/lib/geocoding";

/**
 * Props for the `LocationField` component.
 */
export interface LocationFieldProps {

    /**
     * The place picked, `null` for none.
     */
    place: GeoPoint | null;

    /**
     * Called with the place found for what's typed, where the device is, or `null` once it's emptied.
     */
    onChange: (place: GeoPoint | null) => void;
}

/**
 * Field to pick a place: what's typed (a city, a street, a postal code...) is looked up when
 * pressing Enter or leaving it, and the pin button at its end picks where the device is.
 *
 * @example
 * <LocationField place={filters.place} onChange={(place) => change({ place })} />
 */
export function LocationField({ place, onChange }: LocationFieldProps) {

    const [text, setText] = useState(place?.label ?? "");
    const [looking, setLooking] = useState(false);
    const [error, setError] = useState("");

    /** Looks up what's typed, unless it's what the field already shows. */
    async function lookUp() {
        const query = text.trim();
        setError("");
        if (!query) return onChange(null);
        if (query === place?.label) return;

        setLooking(true);
        try {
            const found = await findPlace(query);
            if (found) {
                setText(found.label);
                onChange(found);
            } else setError("Couldn't find that place.");
        } catch (e) {
            setError(errorMessage(e));
        }
        setLooking(false);
    }

    async function locate() {
        setError("");
        setLooking(true);
        try {
            const here = await currentPosition();
            setText(here.label);
            onChange(here);
        } catch (e) {
            setError(errorMessage(e));
        }
        setLooking(false);
    }

    function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (e.key !== "Enter") return;
        e.preventDefault();
        e.currentTarget.blur();
    }

    return (
        <div className="location-field">
            <div className="location-field-row" aria-busy={looking || undefined}>
                <input
                    type="text"
                    enterKeyHint="search"
                    placeholder="city, street, postal code"
                    aria-label="Location"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={onKeyDown}
                    onBlur={lookUp}
                />
                <button
                    type="button"
                    aria-label="Use my current location"
                    title="Use my current location"
                    // Keeps the focus in the field, so what's typed isn't looked up too
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={locate}
                    disabled={looking}
                >
                    <Icon icon={Location01Icon} />
                </button>
            </div>
            <FormError message={error} />
        </div>
    );
}

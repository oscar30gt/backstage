"use client";

import { Location01Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Combobox, FormError } from "@/components/forms";
import { Icon } from "@/components/icon";
import { errorMessage } from "@/lib/errors";
import { currentPosition, type GeoPoint } from "@/lib/geo";

import { usePlaceSearch } from "../../_hooks/usePlaceSearch";

/**
 * Props for the `LocationField` component.
 */
export interface LocationFieldProps {

    /**
     * The place picked, `null` for none.
     */
    place: GeoPoint | null;

    /**
     * Called with the place picked, where the device is, or `null` once the field is emptied.
     */
    onChange: (place: GeoPoint | null) => void;
}

/**
 * Field to pick a place: the ones what's typed (a city, a street, a postal code...) may be show
 * up in a list to pick from, and the pin button at its end picks where the device is.
 *
 * @example
 * <LocationField place={filters.place} onChange={(place) => change({ place })} />
 */
export function LocationField({ place, onChange }: LocationFieldProps) {

    const search = usePlaceSearch();
    const [locating, setLocating] = useState(false);
    const [locateError, setLocateError] = useState("");

    function type(text: string) {
        setLocateError("");
        search.search(text);
        if (!text.trim()) onChange(null);
    }

    function pick(label: string) {
        const picked = search.places.find((place) => place.label === label);
        if (picked) onChange(picked);
    }

    async function locate() {
        setLocateError("");
        setLocating(true);
        try {
            onChange(await currentPosition());
        } catch (e) {
            setLocateError(errorMessage(e));
        }
        setLocating(false);
    }

    return (
        <div className="location-field">
            <div className="location-field-row" aria-busy={locating || undefined}>
                <Combobox
                    placeholder="City, street, postal code"
                    options={search.places.map(({ label }) => ({ value: label, label }))}
                    value={place && place.label}
                    valueLabel={place?.label}
                    onChange={pick}
                    onSearch={type}
                    loading={search.searching}
                    emptyText="No places found"
                />
                <button
                    type="button"
                    aria-label="Use my current location"
                    title="Use my current location"
                    onClick={locate}
                    disabled={locating}
                >
                    <Icon icon={Location01Icon} />
                </button>
            </div>
            <FormError message={locateError || search.error} />
        </div>
    );
}

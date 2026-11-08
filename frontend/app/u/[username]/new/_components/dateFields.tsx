"use client";

import { Combobox } from "../../../../../components/forms/combobox";
import { FormError } from "../../../../../components/forms/formError";
import type { FieldOption } from "../../../../../components/forms/optionList";
import { Textfield } from "../../../../../components/forms/textfield";
import { useVenueSearch } from "../_hooks/useVenueSearch";
import type { DateDraft } from "../_utils/draft";

/**
 * Props of `DateFields`.
 */
export interface DateFieldsProps {

    /**
     * The date whose fields are shown.
     */
    date: DateDraft;

    /**
     * Called with the fields that changed.
     */
    onChange: (changes: Partial<DateDraft>) => void;
}

/**
 * Fields of a date: day, venue (searched as it's typed), times, prices and where to buy
 * the tickets. The single date's form, and the tour's sheet.
 *
 * @example
 * <DateFields date={date} onChange={(changes) => setDate({ ...date, ...changes })} />
 */
export function DateFields({ date, onChange }: DateFieldsProps) {

    const venues = useVenueSearch();

    // The picked venue stays among the options, it's where the field takes its name from
    const venueOptions: FieldOption[] = [
        ...date.venue ? [{ value: String(date.venue.id), label: date.venue.name }] : [],
        ...venues.places
            .filter((place) => place.id !== date.venue?.id)
            .map((place) => ({ value: String(place.id), label: place.label })),
    ];

    /** Saves the picked place as a venue, then sets it. */
    async function pickVenue(id: string) {
        const venue = await venues.pick(Number(id));
        if (venue) onChange({ venue });
    }

    return <div className="date-fields">
        <Textfield type="date" placeholder="Date" value={date.date} onChange={(value) => onChange({ date: value })} />
        <Combobox
            placeholder="Venue"
            options={venueOptions}
            value={date.venue && String(date.venue.id)}
            onChange={pickVenue}
            onSearch={venues.search}
            loading={venues.searching}
            emptyText="No venues found"
        />
        <div className="new-post-row">
            <Textfield type="time" placeholder="Start time" value={date.startTime} onChange={(startTime) => onChange({ startTime })} />
            <Textfield type="time" placeholder="End time" value={date.endTime} onChange={(endTime) => onChange({ endTime })} />
        </div>
        <div className="new-post-row">
            <Textfield type="number" placeholder="Min price" min={0} step={1} value={date.minPrice} onChange={(minPrice) => onChange({ minPrice })} />
            <Textfield type="number" placeholder="Max price" min={0} step={1} value={date.maxPrice} onChange={(maxPrice) => onChange({ maxPrice })} />
        </div>
        <Textfield type="url" placeholder="Tickets URL" value={date.ticketsUrl} onChange={(ticketsUrl) => onChange({ ticketsUrl })} />
        <FormError message={venues.error} />
    </div>;
}

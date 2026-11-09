"use client";

import "./tourDates.css";

import { Add01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { type FormEvent, useState } from "react";

import { Button, IconButton } from "@/components/buttons";
import { FormError } from "@/components/forms";
import { Sheet, useSheet } from "@/components/sheet";
import { Typography } from "@/components/typography";
import { Format } from "@/lib/format";

import { dateError, type DateDraft, newDate, timeRange } from "../../_utils/draft";
import { DateFields } from "../DateFields";

// ---- Date row ----

/**
 * Props for the `TourDateRow` component.
 */
export interface TourDateRowProps {

    /**
     * The date shown.
     */
    date: DateDraft;

    /**
     * Called when the row is tapped, to edit the date.
     */
    onEdit: () => void;

    /**
     * Called by the bin, to remove the date.
     */
    onRemove: () => void;
}

/**
 * A date of the tour: day, place and times. Tapping it edits it, the bin removes it.
 */
function TourDateRow({ date, onEdit, onRemove }: TourDateRowProps) {

    const { day, month } = Format.dayAndMonth(date.date);

    return (
        <div className="tour-date">
            <button type="button" className="tour-date-open" onClick={onEdit}>
                <span className="tour-date-day">
                    <Typography variant="title" as="span">{day}</Typography>
                    <Typography variant="caption" as="span">{month}</Typography>
                </span>
                <span className="tour-date-place">
                    <Typography variant="body" as="span" bold>{date.venue?.city ?? date.venue?.name ?? ""}</Typography>
                    <Typography variant="caption" as="span">
                        {date.venue?.city ? `${date.venue.name} · ${timeRange(date)}` : timeRange(date)}
                    </Typography>
                </span>
            </button>
            <IconButton icon={Delete02Icon} label="Remove date" className="tour-date-remove" onClick={onRemove} />
        </div>
    );
}

// ---- Date form ----

/**
 * Props for the `DateForm` component.
 */
export interface DateFormProps {

    /**
     * Date the fields start with.
     */
    initial: DateDraft;

    /**
     * Called with the date once it's right, before closing the sheet.
     */
    onSave: (date: DateDraft) => void;
}

/**
 * Fields of the date in the sheet. Saving checks it, and closes the sheet once it's right.
 */
function DateForm({ initial, onSave }: DateFormProps) {

    const { close } = useSheet();
    const [date, setDate] = useState(initial);
    const [error, setError] = useState("");

    function save(e: FormEvent) {
        e.preventDefault();
        const problem = dateError(date);
        setError(problem ?? "");
        if (problem) return;
        onSave(date);
        close();
    }

    return (
        <form className="date-form" onSubmit={save}>
            <DateFields date={date} onChange={(changes) => setDate((current) => ({ ...current, ...changes }))} />
            <FormError message={error} />
            <Button label="Save Changes" type="submit" variant="secondary" fill />
        </form>
    );
}

// ---- Tour dates ----

/**
 * Date being edited in the sheet of `TourDates`.
 */
interface EditedDate {

    /**
     * Copy of the date, so closing the sheet without saving changes nothing.
     */
    date: DateDraft;

    /**
     * Whether it's being added, rather than changed.
     */
    isNew: boolean;
}

/**
 * Props for the `TourDates` component.
 */
export interface TourDatesProps {

    /**
     * Dates of the tour, in order.
     */
    dates: DateDraft[];

    /**
     * Called with the whole list after a date is added, changed or removed.
     */
    onChange: (dates: DateDraft[]) => void;
}

/**
 * Dates of a tour: a row for each, and a button to add one. Adding or tapping a row opens a
 * sheet with its fields.
 *
 * @example
 * <TourDates dates={tour} onChange={setTour} />
 */
export function TourDates({ dates, onChange }: TourDatesProps) {

    const [editing, setEditing] = useState<EditedDate | null>(null);

    function save(saved: DateDraft) {
        onChange(editing?.isNew ? [...dates, saved] : dates.map((date) => date.key === saved.key ? saved : date));
    }

    return (
        <div className="tour-dates">
            {dates.map((date) => <TourDateRow
                key={date.key}
                date={date}
                onEdit={() => setEditing({ date, isNew: false })}
                onRemove={() => onChange(dates.filter((other) => other.key !== date.key))}
            />)}
            <Button label="Add Date" icon={Add01Icon} size="small" variant="secondary" onClick={() => setEditing({ date: newDate(), isNew: true })} />

            {editing && <Sheet title={editing.isNew ? "New Date" : "Edit Date"} resizable onClose={() => setEditing(null)}>
                <DateForm initial={editing.date} onSave={save} />
            </Sheet>}
        </div>
    );
}

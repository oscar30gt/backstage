'use client';

import { FormEvent, useState } from "react";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { HeaderButton } from "../../../../../components/layout/header/headerButton";
import { Sheet, useSheet } from "../../../../../components/sheet/sheet";
import { Typography } from "../../../../../components/typography";
import { dateError, DateDraft, dayAndMonth, newDate, timeRange } from "../draft";
import { DateFields } from "./dateFields";

interface TourDatesProps {
    dates: DateDraft[];

    /** Called with the whole list after a date is added, changed or removed. */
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
    // Date in the sheet, and whether it's being added. The sheet edits a copy, so closing it
    // without saving changes nothing
    const [editing, setEditing] = useState<{ date: DateDraft; isNew: boolean } | null>(null);

    function save(saved: DateDraft) {
        onChange(editing?.isNew ? [...dates, saved] : dates.map(date => date.key === saved.key ? saved : date));
    }

    return <div className="tour-dates">
        {dates.map(date => <TourDateRow
            key={date.key}
            date={date}
            onEdit={() => setEditing({ date, isNew: false })}
            onRemove={() => onChange(dates.filter(other => other.key !== date.key))}
        />)}
        <Button label="Add Date" icon="plus" size="small" style="secondary" onClick={() => setEditing({ date: newDate(), isNew: true })} />

        {editing && <Sheet title={editing.isNew ? "New Date" : "Edit Date"} onClose={() => setEditing(null)}>
            <DateForm initial={editing.date} onSave={save} />
        </Sheet>}
    </div>;
}

/** A date of the tour: day, place and times. Tapping it edits it, the bin removes it. */
function TourDateRow({ date, onEdit, onRemove }: { date: DateDraft; onEdit: () => void; onRemove: () => void }) {
    const { day, month } = dayAndMonth(date.date);

    return <div className="tour-date">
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
        <HeaderButton icon={Delete02Icon} label="Remove date" className="tour-date-remove" onClick={onRemove} />
    </div>;
}

/** Fields of the date in the sheet. Saving checks it, and closes the sheet once it's right. */
function DateForm({ initial, onSave }: { initial: DateDraft; onSave: (date: DateDraft) => void }) {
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

    return <form className="date-form" onSubmit={save}>
        <DateFields date={date} onChange={changes => setDate(current => ({ ...current, ...changes }))} />
        <FormError message={error} />
        <Button label="Save Changes" type="submit" style="secondary" fill />
    </form>;
}

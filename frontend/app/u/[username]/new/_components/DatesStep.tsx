"use client";

import { type Dispatch, type SetStateAction, useState } from "react";

import { Button } from "@/components/buttons";
import { FormError } from "@/components/forms";
import { BottomActions } from "@/components/layout";
import { useNavigation } from "@/components/navigation";
import { TabView } from "@/components/tab-view";

import { datesError, type DateDraft, type PostDates } from "../_utils/draft";
import { DateFields } from "./DateFields";
import { TourDates } from "./tour-dates/TourDates";

/**
 * Props for the `DatesStep` component.
 */
export interface DatesStepProps {

    /**
     * Dates of the draft, both the single one and the tour's.
     */
    dates: PostDates;

    /**
     * Changes the dates of the draft.
     */
    setDates: Dispatch<SetStateAction<PostDates>>;
}

/**
 * Second step of a new post: a single date, or the dates of a tour. Both are kept while
 * switching tabs, the selected one is posted.
 *
 * Not a form: the tour's sheet has its own, which can't be inside another.
 */
export function DatesStep({ dates, setDates }: DatesStepProps) {

    const { open } = useNavigation();
    const [error, setError] = useState("");

    /** Checks the selected dates, then opens the preview. */
    function next() {
        const problem = datesError(dates);
        setError(problem ?? "");
        if (!problem) open("preview");
    }

    const setSingle = (changes: Partial<DateDraft>) => setDates((current) => ({ ...current, single: { ...current.single, ...changes } }));
    const setTour = (tour: DateDraft[]) => setDates((current) => ({ ...current, tour }));

    return (
        <div className="new-post-step">
            <TabView
                label="Post type"
                defaultSelected={dates.mode === "tour" ? 1 : 0}
                onSelect={(index) => {
                    setError("");
                    setDates((current) => ({ ...current, mode: index === 1 ? "tour" : "single" }));
                }}
                tabs={[
                    { label: "Single Date", content: <DateFields date={dates.single} onChange={setSingle} /> },
                    { label: "Tour", content: <TourDates dates={dates.tour} onChange={setTour} /> },
                ]}
            />
            <FormError message={error} />
            <BottomActions>
                <Button label="Next" fill onClick={next} />
            </BottomActions>
        </div>
    );
}

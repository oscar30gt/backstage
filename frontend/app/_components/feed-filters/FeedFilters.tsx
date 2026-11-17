"use client";

import "./feedFilters.css";

import { useState } from "react";

import { Button } from "@/components/buttons";
import { Collapsible } from "@/components/collapsible";
import { ArtistsField, Slider, Textfield, Toggle } from "@/components/forms";
import { GenreBubble } from "@/components/genre-bubble";
import { Sheet, useSheet } from "@/components/sheet";
import { MAX_AGE_RATING_OPTIONS } from "@/lib/ageRatings";
import { Format } from "@/lib/format";
import { GENRES } from "@/lib/genres";

import { DISTANCE_SCALE, formatDistance, MAX_DISTANCE_KM, MIN_DISTANCE_KM } from "../../_utils/distance";
import { EMPTY_FILTERS, type FeedFilters as Filters, MAX_PRICE } from "../../_utils/feedFilters";
import { LocationField } from "./LocationField";

/** Steps of the price slider, in euros. */
const PRICE_STEP = 5;

/** Sections of the sheet, each opened on its own. */
type Section = "artist" | "genre" | "age" | "location" | "date" | "pricing";

/** A price as it's shown, the highest one meaning any above it too, e.g. `"20 €"` or `"500 €+"`. */
const formatPrice = (euros: number) => euros >= MAX_PRICE ? `${MAX_PRICE} €+` : `${euros} €`;

/** A day of the date filter as it's shown, e.g. `"Aug 21"`. */
const formatDay = (day: string) => Format.day(`${day}T00:00`);

// ---- Form ----

/**
 * Props for the `FiltersForm` component.
 */
interface FiltersFormProps {

    /**
     * The filters applied, which the form starts from.
     */
    filters: Filters;

    /**
     * Called with the filters to apply, before the sheet slides away.
     */
    onApply: (filters: Filters) => void;
}

/** What the sheet shows: a section for each filter, and the buttons to apply or clear them. */
function FiltersForm({ filters, onApply }: FiltersFormProps) {

    const { close } = useSheet();
    // Applied only when pressing Apply
    const [draft, setDraft] = useState(filters);
    const [open, setOpen] = useState<Section[]>([]);

    const change = (changes: Partial<Filters>) => setDraft((prev) => ({ ...prev, ...changes }));
    const toggle = (section: Section) => setOpen((prev) => prev.includes(section) ? prev.filter((other) => other !== section) : [...prev, section]);
    const section = (name: Section) => ({ open: open.includes(name), onToggle: () => toggle(name) });

    const { artists, genres, maxAgeRating, place, distanceKm, dateFrom, dateUntil, range, price } = draft;
    const ageSummary = MAX_AGE_RATING_OPTIONS.find((option) => option.value === maxAgeRating)?.label ?? "";
    const dateSummary = !dateFrom ? "" : range ? `${formatDay(dateFrom)} – ${dateUntil ? formatDay(dateUntil) : "…"}` : formatDay(dateFrom);
    const priceSummary = price[0] === 0 && price[1] === MAX_PRICE ? "" : price.map(formatPrice).join(" – ");

    function apply(filters: Filters) {
        onApply(filters);
        close();
    }

    return (
        <div className="feed-filters">
            <div className="feed-filters-sections">
                <Collapsible title="Artist" summary={artists.length ? `${artists.length} picked` : ""} {...section("artist")}>
                    <ArtistsField artists={artists} onChange={(artists) => change({ artists })} placeholder="Search artists" listLabel="Artists picked" />
                </Collapsible>

                <Collapsible title="Genre" summary={genres.length ? `${genres.length} picked` : ""} {...section("genre")}>
                    <div className="feed-filters-genres">
                        {GENRES.map((genre) => {
                            const selected = genres.includes(genre);
                            return <GenreBubble
                                key={genre}
                                name={genre}
                                selected={selected}
                                onToggle={() => change({ genres: selected ? genres.filter((other) => other !== genre) : [...genres, genre] })}
                            />;
                        })}
                    </div>
                </Collapsible>

                <Collapsible title="Age rating" summary={ageSummary} {...section("age")}>
                    <div className="feed-filters-genres">
                        {MAX_AGE_RATING_OPTIONS.map(({ value, label }) => {
                            const selected = maxAgeRating === value;
                            return <GenreBubble
                                key={value}
                                name={label}
                                selected={selected}
                                onToggle={() => change({ maxAgeRating: selected ? null : value })}
                            />;
                        })}
                    </div>
                </Collapsible>

                <Collapsible title="Location" summary={place ? `${formatDistance(distanceKm)} from ${place.label}` : ""} {...section("location")}>
                    <LocationField place={place} onChange={(place) => change({ place })} />
                    <Slider
                        label="Distance"
                        value={[distanceKm]}
                        onChange={([km]) => change({ distanceKm: km })}
                        min={MIN_DISTANCE_KM}
                        max={MAX_DISTANCE_KM}
                        scale={DISTANCE_SCALE}
                        format={formatDistance}
                    />
                </Collapsible>

                <Collapsible title="Date" summary={dateSummary} {...section("date")}>
                    <Textfield type="date" placeholder={range ? "From" : "Date"} value={dateFrom} onChange={(dateFrom) => change({ dateFrom })} />
                    <Toggle checked={range} onChange={(range) => change({ range })}>Range</Toggle>
                    {range && <Textfield type="date" placeholder="Until" value={dateUntil} onChange={(dateUntil) => change({ dateUntil })} />}
                </Collapsible>

                <Collapsible title="Pricing" summary={priceSummary} {...section("pricing")}>
                    <Slider
                        label="Ticket price"
                        value={price}
                        onChange={(price) => change({ price: price as [number, number] })}
                        min={0}
                        max={MAX_PRICE}
                        step={PRICE_STEP}
                        format={formatPrice}
                    />
                </Collapsible>
            </div>

            <div className="feed-filters-actions">
                <Button label="Apply" fill onClick={() => apply(draft)} />
                <Button label="Clear Filters" variant="secondary" fill onClick={() => apply(EMPTY_FILTERS)} />
            </div>
        </div>
    );
}

// ---- Sheet ----

/**
 * Props for the `FeedFilters` component.
 */
export interface FeedFiltersProps {

    /**
     * The filters applied to the feed, which the sheet starts from.
     */
    filters: Filters;

    /**
     * Called with the filters to apply: the ones picked, or none after Clear Filters.
     */
    onApply: (filters: Filters) => void;

    /**
     * Called once it has slid away. Stop rendering it in it.
     */
    onClose: () => void;
}

/**
 * Sheet to filter the feed by artist, genre, highest age rating, location (and how far from it),
 * date (or range) and price range, each in a section that opens and closes. What's picked is
 * applied only by pressing Apply; Clear Filters applies none.
 *
 * @example
 * {filtering && <FeedFilters filters={filters} onApply={setFilters} onClose={() => setFiltering(false)} />}
 */
export function FeedFilters({ filters, onApply, onClose }: FeedFiltersProps) {
    return (
        <Sheet title="Filters" resizable onClose={onClose}>
            <FiltersForm filters={filters} onApply={onApply} />
        </Sheet>
    );
}

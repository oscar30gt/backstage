"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { ImagePicker } from "../../../../../components/forms/imagePicker";
import { Textfield } from "../../../../../components/forms/textfield";
import { TicketPost } from "../../../../../components/post/ticketPost";
import { TabView } from "../../../../../components/tabView";
import { Typography } from "../../../../../components/typography";
import { API, ApiError } from "../../../../../lib/api/endpoints";
import type { CreatePostDateBody, PostRes, VenueRes } from "../../../../../lib/api/types";
import { errorMessage } from "../../../../login/flow";
import { ImageStorage } from "../../../../../lib/supabase/images";
import { toWebp } from "../../../../../lib/webp";
import { themeColor as getThemeColor } from "../../../../../lib/themeColor";

type CreatePostFormProps = {
    onCreated: (post: PostRes) => void;
    onCancel: () => void;
};

type EditableDate = Omit<CreatePostDateBody, "startTime" | "endTime"> & {
    key: number;
    date: string;
    startTime: string;
    endTime: string;
};
type PhotonPlace = {
    id: number;
    name: string;
    lat: number;
    lng: number;
    label: string;
};

const LEISURE_AMENITIES = new Set([
    "arts_centre", "bar", "biergarten", "cafe", "cinema", "club",
    "community_centre", "conference_centre", "events_venue", "fast_food",
    "music_venue", "nightclub", "pub", "restaurant", "theatre",
]);
const LEISURE_VALUES = new Set(["stadium", "sports_centre", "track", "water_park"]);

function newDate(key: number): EditableDate {
    return { key, venue: 0, date: "", startTime: "", endTime: "", minPrice: null, maxPrice: null, ticketsUrl: null };
}

function toHexColor(color: string): string {
    const match = color.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\)$/);
    if (!match) return color;
    return `#${match.slice(1).map(channel => Number(channel).toString(16).padStart(2, "0")).join("")}`;
}

export function CreatePostForm({ onCreated, onCancel }: CreatePostFormProps) {
    const [step, setStep] = useState<"details" | "dates" | "preview">("details");
    const [mode, setMode] = useState<"single" | "tour">("single");
    const [venues, setVenues] = useState<VenueRes[]>([]);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [bannerUrl, setBannerUrl] = useState("");
    const [ageRating, setAgeRating] = useState("");
    const [themeColor, setThemeColor] = useState("#8c5a2b");
    const [mentions, setMentions] = useState("");
    const [commentsEnabled, setCommentsEnabled] = useState(true);
    const [dates, setDates] = useState<EditableDate[]>([newDate(1)]);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [venueQueries, setVenueQueries] = useState<Record<number, string>>({});
    const [photonPlaces, setPhotonPlaces] = useState<Record<number, PhotonPlace[]>>({});
    const [venueLoading, setVenueLoading] = useState(false);
    const searchSequence = useRef(0);
    const searchTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

    useEffect(() => {
        API.listVenues({ limit: 100 })
            .then(({ venues: loaded }) => setVenues(loaded))
            .catch(e => setError(errorMessage(e)));
        return () => {
            Object.values(searchTimers.current).forEach(timer => clearTimeout(timer));
        };
    }, []);

    useEffect(() => {
        if (!bannerUrl) {
            setThemeColor("#8c5a2b");
            return;
        }
        let cancelled = false;
        void getThemeColor(bannerUrl).then(color => {
            if (!cancelled && color) setThemeColor(color);
        });
        return () => {
            cancelled = true;
        };
    }, [bannerUrl]);

    function updateDate(key: number, patch: Partial<EditableDate>) {
        setDates(current => current.map(date => date.key === key ? { ...date, ...patch } : date));
    }

    function selectMode(nextMode: "single" | "tour") {
        setMode(nextMode);
        if (nextMode === "single") setDates(current => current.slice(0, 1));
    }

    async function searchVenues(dateKey: number, value: string) {
        const query = value.trim();
        const sequence = ++searchSequence.current;
        if (!query) {
            setPhotonPlaces(current => ({ ...current, [dateKey]: [] }));
            return;
        }
        setVenueLoading(true);
        setError("");
        try {
            const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=8`);
            if (!response.ok) throw new Error("Venue search failed.");
            const data = await response.json() as { features?: Array<{
                properties?: {
                    osm_id?: number;
                    name?: string;
                    city?: string;
                    country?: string;
                    osm_key?: string;
                    osm_value?: string;
                };
                geometry?: { coordinates?: [number, number] };
            }> };
            if (sequence !== searchSequence.current) return;
            const places = (data.features ?? []).flatMap(feature => {
                const properties = feature.properties;
                const isLeisure = properties?.osm_key === "amenity"
                    ? LEISURE_AMENITIES.has(properties.osm_value ?? "")
                    : properties?.osm_key === "leisure" && LEISURE_VALUES.has(properties.osm_value ?? "");
                if (!isLeisure) return [];
                const id = properties?.osm_id;
                const coordinates = feature.geometry?.coordinates;
                const name = properties?.name;
                if (!id || !coordinates || !name) return [];
                const suffix = [properties?.city, properties?.country].filter(Boolean).join(", ");
                return [{ id, name, lat: coordinates[1], lng: coordinates[0], label: suffix ? `${name}, ${suffix}` : name }];
            });
            setPhotonPlaces(current => ({ ...current, [dateKey]: places }));
        } catch (e) {
            if (sequence === searchSequence.current) setError(errorMessage(e));
        } finally {
            if (sequence === searchSequence.current) setVenueLoading(false);
        }
    }

    async function createVenue(place: PhotonPlace, dateKey: number) {
        searchSequence.current++;
        setVenueQueries(current => ({ ...current, [dateKey]: place.label }));
        setPhotonPlaces(current => ({ ...current, [dateKey]: [] }));
        setVenueLoading(true);
        setError("");
        try {
            const existingVenue = venues.find(venue => venue.id === place.id);
            if (existingVenue) {
                updateDate(dateKey, { venue: existingVenue.id });
                setVenueQueries(current => ({ ...current, [dateKey]: existingVenue.name }));
                return;
            }
            const { venue } = await API.createVenue({
                id: place.id,
                name: place.name,
                location: { lat: place.lat, lng: place.lng },
            });
            setVenues(current => [...current, venue]);
            updateDate(dateKey, { venue: venue.id });
            setVenueQueries(current => ({ ...current, [dateKey]: venue.name }));
        } catch (e) {
            if (e instanceof ApiError && e.status === 409) {
                const { venue } = await API.getVenue(place.id);
                setVenues(current => current.some(item => item.id === venue.id) ? current : [...current, venue]);
                updateDate(dateKey, { venue: venue.id });
                setVenueQueries(current => ({ ...current, [dateKey]: venue.name }));
                return;
            }
            setError(errorMessage(e));
        } finally {
            setVenueLoading(false);
        }
    }

    function nextFromDetails(event: FormEvent) {
        event.preventDefault();
        setError("");
        if (!title.trim()) {
            setError("A title is required.");
            return;
        }
        setStep("dates");
    }

    function nextFromDates(event: FormEvent) {
        event.preventDefault();
        setError("");
        if (venues.length === 0) {
            setError("No venues available. Add a venue before publishing.");
            return;
        }
        if (dates.some(date => !date.venue || !date.date || !date.startTime)) {
            setError("Every date needs a date, venue and start time.");
            return;
        }
        const invalidPrice = dates.find(date =>
            (date.minPrice !== null && (!Number.isInteger(date.minPrice) || date.minPrice < 0 || date.minPrice > 32767))
            || (date.maxPrice !== null && (!Number.isInteger(date.maxPrice) || date.maxPrice < 0 || date.maxPrice > 32767))
            || (date.minPrice !== null && date.maxPrice !== null && date.minPrice > date.maxPrice)
        );
        if (invalidPrice) {
            setError("Prices must be whole numbers from 0 to 32767, and the minimum cannot exceed the maximum.");
            return;
        }
        setStep("preview");
    }

    async function publish() {
        setSaving(true);
        setError("");
        try {
            let savedBanner = bannerUrl.trim() || null;
            if (savedBanner?.startsWith("blob:") || savedBanner?.startsWith("data:")) {
                const file = await (await fetch(savedBanner)).blob();
                savedBanner = await ImageStorage.upload(await toWebp(file, { width: 1200, height: 800 }));
            }
            const { post } = await API.createPost({
                title: title.trim(),
                description: description.trim() || null,
                bannerUrl: savedBanner,
                ageRating: ageRating ? Number(ageRating) : null,
                themeColor: toHexColor(themeColor),
                mentions: mentions.split(",").map(value => value.trim()).filter(Boolean),
                commentsEnabled,
                dates: dates.map(({ key, date, startTime, endTime, ...rest }) => ({
                    ...rest,
                    startTime: `${date}T${startTime}`,
                    endTime: endTime ? `${date}T${endTime}` : null,
                })),
            });
            onCreated(post);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSaving(false);
        }
    }

    if (step === "details") return <form className="post-creation-screen" onSubmit={nextFromDetails}>
        <ImagePicker label="Post image (optional)" value={bannerUrl} onPick={setBannerUrl} onClear={() => setBannerUrl("")} ratio={16 / 9} />
        <Textfield label="Title" placeholder="Post title" value={title} onChange={setTitle} />
        <label className="post-creation-label" htmlFor="post-description">Description</label>
        <textarea id="post-description" value={description} onChange={event => setDescription(event.target.value)} />
        <Textfield placeholder="Age rating" type="number" value={ageRating} onChange={setAgeRating} />
        <FormError message={error} />
        <Button label="Next" type="submit" />
    </form>;

    /**
     * Date editors of one of the tabs: just the first date, or all the tour's. Each tab
     * draws its own, so the one fading out keeps its look while switching.
     */
    const dateEditors = (tabMode: "single" | "tour") => <div className="post-creation-dates">
        <div className="post-creation-heading">
            <Typography variant="title">{tabMode === "tour" ? "Tour dates" : "Date"}</Typography>
            {tabMode === "tour" && <Button label="Add date" size="small" style="secondary" onClick={() => setDates(current => [...current, newDate(Date.now())])} />}
        </div>
        {(tabMode === "tour" ? dates : dates.slice(0, 1)).map((date, index) => <fieldset className="post-date-editor" key={date.key}>
            <legend>{tabMode === "tour" ? `Date ${index + 1}` : "Date"}</legend>
            <label>Date
                <input type="date" value={date.date} onChange={event => updateDate(date.key, { date: event.target.value })} />
            </label>
            <div className="venue-search">
                <Textfield
                    placeholder="Venue"
                    value={venueQueries[date.key] ?? venues.find(venue => venue.id === date.venue)?.name ?? ""}
                    onChange={value => {
                        setVenueQueries(current => ({ ...current, [date.key]: value }));
                        const previousTimer = searchTimers.current[date.key];
                        if (previousTimer) clearTimeout(previousTimer);
                        searchTimers.current[date.key] = setTimeout(() => {
                            void searchVenues(date.key, value);
                        }, 300);
                    }}
                />
            </div>
            {(photonPlaces[date.key] ?? []).length > 0 && <div className="venue-results">
                {(photonPlaces[date.key] ?? []).map(place => <div className="venue-result" key={place.id}>
                    <span>{place.label}</span>
                    <Button label="Use venue" size="small" onClick={() => createVenue(place, date.key)} disabled={venueLoading} />
                </div>)}
            </div>}
            <label>Start time
                <input type="time" value={date.startTime} onChange={event => updateDate(date.key, { startTime: event.target.value })} />
            </label>
            <label>End time
                <input type="time" value={date.endTime} onChange={event => updateDate(date.key, { endTime: event.target.value })} />
            </label>
            <div className="post-date-prices">
                <Textfield placeholder="Min price" type="number" value={date.minPrice?.toString() ?? ""} onChange={value => updateDate(date.key, { minPrice: value ? Number(value) : null })} />
                <Textfield placeholder="Max price" type="number" value={date.maxPrice?.toString() ?? ""} onChange={value => updateDate(date.key, { maxPrice: value ? Number(value) : null })} />
            </div>
            <Textfield placeholder="Tickets URL" value={date.ticketsUrl ?? ""} onChange={value => updateDate(date.key, { ticketsUrl: value || null })} />
            {tabMode === "tour" && dates.length > 1 && <Button label="Remove date" destructive style="secondary" size="small" onClick={() => setDates(current => current.filter(item => item.key !== date.key))} />}
        </fieldset>)}
    </div>;

    if (step === "dates") return <form className="post-creation-screen" onSubmit={nextFromDates}>
        <TabView
            label="Post type"
            defaultSelected={mode === "tour" ? 1 : 0}
            onSelect={index => selectMode(index === 1 ? "tour" : "single")}
            tabs={[
                { label: "Single Date", content: dateEditors("single") },
                { label: "Tour", content: dateEditors("tour") },
            ]}
        />
        <FormError message={error} />
        <div className="post-creation-actions">
            <Button label="Back" style="secondary" onClick={() => setStep("details")} />
            <Button label="Next" type="submit" />
        </div>
    </form>;

    const previewPost = {
        id: 0,
        title,
        description,
        bannerUrl: bannerUrl || null,
        themeColor,
        genre: null,
        ageRating: ageRating ? Number(ageRating) : null,
        commentsEnabled,
        owner: "",
        creationDate: new Date().toISOString(),
        mentions: mentions.split(",").map(value => value.trim()).filter(Boolean),
        dates: dates.length,
        likes: 0,
        comments: 0,
        liked: false,
    };

    return <section className="post-creation-screen">
        <Typography variant="title">Preview</Typography>
        <Textfield placeholder="@mentions" value={mentions} onChange={setMentions} />
        <label className="post-creation-toggle">
            <span>Allow comments</span>
            <input type="checkbox" checked={commentsEnabled} onChange={event => setCommentsEnabled(event.target.checked)} />
        </label>
        <TicketPost
            {...previewPost}
            bannerPic={previewPost.bannerUrl ?? undefined}
            datesCount={dates.length}
            commentsCount={0}
            likesCount={0}
            sharesCount={0}
            interactive={false}
        />
        <FormError message={error} />
        <div className="post-creation-actions">
            <Button label="Back" style="secondary" onClick={() => setStep("dates")} />
            <Button label={saving ? "Publishing..." : "Publish"} disabled={saving} onClick={publish} />
        </div>
    </section>;
}

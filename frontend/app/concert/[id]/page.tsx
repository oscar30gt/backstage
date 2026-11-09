"use client";

import "./page.css";

import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/buttons";
import { Format } from "@/lib/format";

import { ConcertActions } from "./_components/concert-actions/ConcertActions";
import { ConcertDetails } from "./_components/concert-details/ConcertDetails";
import { ConcertHero } from "./_components/concert-hero/ConcertHero";
import { ConcertMap } from "./_components/concert-map/ConcertMap";
import { ConcertSkeleton } from "./_components/concert-skeleton/ConcertSkeleton";
import { RatingModal } from "./_components/rating-modal/RatingModal";
import { useConcert } from "./_hooks/useConcert";

/**
 * Concert of a date, `/concert/:id?postId=`: its picture and title, going to it (or rating it
 * once it happened), its details, the artist and a map. Until it starts, a button to buy the
 * tickets floats at the bottom.
 */
export default function Page() {

    const { id } = useParams<{ id: string }>();
    const postId = useSearchParams().get("postId");
    const concert = useConcert(Number(id), postId ? Number(postId) : null);

    const [wannaGo, setWannaGo] = useState(false);
    const [beenThere, setBeenThere] = useState(false);
    const [rating, setRating] = useState(0);
    const [ratingOpen, setRatingOpen] = useState(false);

    if (!concert) return <div id="concert-page">
        <ConcertSkeleton />
    </div>;

    const past = new Date(concert.startTime).getTime() < Date.now();

    /** Going or not before the concert. After it, rating it, or taking the rating back. */
    function press() {
        if (!past) return setWannaGo((going) => !going);
        if (!beenThere) return setRatingOpen(true);
        setBeenThere(false);
        setRating(0);
    }

    return (
        <div id="concert-page">
            <ConcertHero concert={concert} />

            <main>
                <ConcertActions
                    past={past}
                    active={past ? beenThere : wannaGo}
                    rating={rating}
                    goingCount={concert.goingCount}
                    onPress={press}
                />
                <ConcertDetails concert={concert} />

                <section className="concert-description">
                    {concert.description.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                    {concert.priceZones.length > 0 && <ul>
                        {concert.priceZones.map((zone) => <li key={zone}>{zone}</li>)}
                    </ul>}
                </section>

                <section className="concert-section">
                    <h2>{`About ${concert.artistName}`}</h2>
                    <p className="concert-biography">{Format.biography(concert.artistBiography)}</p>
                </section>

                <section className="concert-section">
                    <h2>Getting There</h2>
                    <ConcertMap venueName={concert.venueName} venueAddress={concert.venueAddress} location={concert.location} />
                </section>
            </main>

            {!past && concert.ticketsUrl && <div className="concert-buy">
                <Button label="Buy Tickets" href={concert.ticketsUrl} target="_blank" fill />
            </div>}

            {ratingOpen && <RatingModal
                title={concert.title}
                venueName={concert.venueName}
                rating={rating}
                onRate={setRating}
                onSave={() => {
                    setBeenThere(true);
                    setRatingOpen(false);
                }}
                onClose={() => setRatingOpen(false)}
            />}
        </div>
    );
}

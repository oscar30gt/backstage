"use client";

import "./page.css";

import { notFound, useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/buttons";
import { ExtensibleText } from "@/components/extensible-text";
import { BottomActions, Header, HeaderLogo } from "@/components/layout";
import { Typography } from "@/components/typography";
import { Format } from "@/lib/format";

import { ConcertActions } from "./_components/concert-actions/ConcertActions";
import { ConcertDetails } from "./_components/concert-details/ConcertDetails";
import { ConcertHero } from "./_components/concert-hero/ConcertHero";
import { ConcertMap } from "./_components/concert-map/ConcertMap";
import { ConcertSkeleton } from "./_components/concert-skeleton/ConcertSkeleton";
import { RatingSheet } from "./_components/rating-sheet/RatingSheet";
import { type Concert, useConcert } from "./_hooks/useConcert";
import { useConcertMarks } from "./_hooks/useConcertMarks";

/**
 * Props for the `ConcertPage` component.
 */
interface ConcertPageProps {

    /**
     * The concert shown.
     */
    concert: Concert;
}

/**
 * A loaded concert. Before it starts, the user can want to go to it, and buy tickets from the
 * bottom of the page; after it, mark that they have been, rating it in a sheet. Guests go to
 * the login instead.
 */
function ConcertPage({ concert }: ConcertPageProps) {

    const router = useRouter();
    const past = new Date(concert.startTime).getTime() < Date.now();
    const { marks, loggedIn, toggleWannaGo, markBeen, unmarkBeen, dialog } = useConcertMarks(concert, past);
    const [ratingOpen, setRatingOpen] = useState(false);

    /** Going or not before the concert. After it, rating it, or taking the mark back. */
    function press() {
        if (!loggedIn) return router.push("/login");
        if (!past) return toggleWannaGo();
        if (marks?.marked) return unmarkBeen();
        setRatingOpen(true);
    }

    return (
        <div id="concert-page">
            <ConcertHero concert={concert} />

            <main>
                <ConcertActions
                    title={concert.title}
                    past={past}
                    marked={marks?.marked}
                    total={marks?.total}
                    avgRating={marks?.avgRating ?? null}
                    onPress={press}
                />
                <ConcertDetails concert={concert} />

                <section className="concert-description">
                    <Typography className="concert-description-text">{concert.description}</Typography>
                    {concert.priceZones.length > 0 && <ul>
                        {concert.priceZones.map((zone) => <li key={zone}><Typography variant="label">{zone}</Typography></li>)}
                    </ul>}
                </section>

                <section className="concert-section">
                    <Typography variant="title">{`About ${concert.artistName}`}</Typography>
                    <ExtensibleText title={`About ${concert.artistName}`} text={Format.biography(concert.artistBiography)} />
                </section>

                {/* Custom venues have no location, so no map */}
                {concert.location && <section className="concert-section">
                    <Typography variant="title">Getting There</Typography>
                    <ConcertMap
                        venueName={concert.venueName}
                        venueAddress={concert.venueAddress}
                        location={concert.location}
                    />
                </section>}

                {!past && concert.ticketsUrl && <BottomActions>
                    <Button label="Buy Tickets" href={concert.ticketsUrl} target="_blank" className="concert-buy-button" fill />
                </BottomActions>}
            </main>

            {ratingOpen && <RatingSheet
                rating={marks?.rating ?? 0}
                onSave={markBeen}
                onClose={() => setRatingOpen(false)}
            />}
            {dialog}
        </div>
    );
}

/**
 * Props for the `ConcertError` component.
 */
interface ConcertErrorProps {

    /**
     * Called by the Try Again button.
     */
    onRetry: () => void;
}

/**
 * Shown when the concert couldn't be loaded, e.g. without connection: a way to try again.
 */
function ConcertError({ onRetry }: ConcertErrorProps) {

    return (
        <div id="concert-page">
            <Header><HeaderLogo /></Header>
            <main className="concert-error">
                <Typography variant="subtitle" align="center">Couldn't load this concert.</Typography>
                <Button label="Try Again" variant="secondary" onClick={onRetry} />
            </main>
        </div>
    );
}

/**
 * Concert of a date, `/concert/:id`: its picture and title, going to it (or rating it
 * once it happened), its details, the artist and a map. A date that doesn't exist is a 404.
 */
export default function Page() {

    const { id } = useParams<{ id: string }>();
    const { concert, retry } = useConcert(Number(id));

    if (!concert) return <div id="concert-page">
        <ConcertSkeleton />
    </div>;

    if (concert === "missing") notFound();
    if (concert === "error") return <ConcertError onRetry={retry} />;

    // Keyed, so the marks and the sheet start over for another concert
    return <ConcertPage concert={concert} key={concert.id} />;
}

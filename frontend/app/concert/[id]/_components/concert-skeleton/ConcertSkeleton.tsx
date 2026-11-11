import "../concert-actions/concertActions.css";
import "../concert-details/concertDetails.css";
import "../concert-hero/concertHero.css";
import "./concertSkeleton.css";

import { Header, HeaderLogo } from "@/components/layout";
import { Skeleton } from "@/components/skeleton";

/** Facts of the details card, as many as `ConcertDetails` shows. */
const DETAILS = 6;

/** Widths of the lines of a paragraph, so it ends like text does. */
const PARAGRAPH = ["100%", "96%", "98%", "60%"];

/**
 * Lines of a paragraph of the concert's text, while it loads.
 */
function ParagraphSkeleton() {

    return (
        <div className="concert-paragraph-skeleton">
            {PARAGRAPH.map((width, i) => <Skeleton text="body" width={width} key={i} />)}
        </div>
    );
}

/**
 * Placeholder of a concert while it loads, laid out like its page with the same classes: the
 * hero with its titles, the buttons, the details card, the description, the artist and the map.
 *
 * @example
 * if (!concert) return <div id="concert-page"><ConcertSkeleton /></div>;
 */
export function ConcertSkeleton() {

    return (
        <>
            <div className="concert-hero">
                <Skeleton radius="none" className="concert-hero-skeleton" />
                <div className="concert-hero-gradient" />

                <Header className="concert-hero-header">
                    <HeaderLogo />
                </Header>

                <div className="concert-hero-titles">
                    <Skeleton text="body" width="9rem" align="center" />
                    <Skeleton text="headline" width="14rem" align="center" />
                </div>
            </div>

            <main aria-busy="true" aria-label="Loading concert">
                <section className="concert-actions">
                    <div className="concert-actions-row">
                        <Skeleton radius="medium" className="concert-actions-main-skeleton" />
                        <Skeleton radius="medium" className="concert-actions-share-skeleton" />
                    </div>
                    <Skeleton text="caption" width="4rem" />
                </section>

                <section className="concert-details">
                    {Array.from({ length: DETAILS }, (_, i) => <div className="concert-details-item" key={i}>
                        <Skeleton radius="full" className="concert-details-icon-skeleton" />
                        <Skeleton text="label" width="70%" />
                    </div>)}
                </section>

                <ParagraphSkeleton />

                <section className="concert-section">
                    <Skeleton text="title" width="12rem" />
                    <ParagraphSkeleton />
                </section>

                <section className="concert-section">
                    <Skeleton text="title" width="9rem" />
                    <Skeleton className="concert-map-skeleton" />
                </section>
            </main>
        </>
    );
}

"use client";

import React from "react";
import { TicketPost, TicketPostProps } from "./ticketPost";
import { Typography } from "../typography";
import "./tourPreviewModal.css";

/**
 * Value Object representing a single concert row inside a Tour (`concerts` + `venues` tables).
 */
export interface TourConcertDate {

    /** Unique concert identifier (`concerts.id`). */
    id: number;

    /** Formatted date string (e.g. `"June 01"`). */
    dateLabel: string;

    /** Venue name (`venues.name`, e.g. `"SoFi Stadium"`). */
    venueName: string;

    /** External ticket vendor URL (`concerts.tickets_url`). */
    ticketsUrl?: string;
}

/**
 * Props of `TourPreviewModal`.
 */
export interface TourPreviewModalProps {

    /** Post properties passed directly to the reusable `TicketPost` component. */
    post: TicketPostProps;

    /** List of concert dates belonging to this tour. */
    dates: TourConcertDate[];

    /** Called when clicking the dark backdrop outside the modal. */
    onClose?: () => void;

    /** Called when clicking a specific concert row to navigate to `/concert/<id>`. */
    onSelectConcert?: (concertId: number) => void;
}

/**
 * Backstage TourPreviewModal component.
 * Displays the `TicketPost` on the left and the scrollable "All Dates" list on the right.
 */
export function TourPreviewModal({
    post,
    dates,
    onClose,
    onSelectConcert,
}: TourPreviewModalProps) {

    const handleBuyClick = (e: React.MouseEvent, url?: string) => {
        e.stopPropagation();
        if (url && typeof window !== "undefined") {
            window.open(url, "_blank", "noopener,noreferrer");
        }
    };

    return (
        <div className="backstage-tour-overlay" onClick={onClose}>
            <div
                className="backstage-tour-modal"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Left column: Reusable TicketPost component */}
                <TicketPost
                    {...post}
                    datesCount={dates.length || post.datesCount}
                />

                {/* Right column: Scrollable All Dates section */}
                <section className="backstage-tour-dates">
                    <Typography variant="headline" className="backstage-tour-dates-heading">All Dates</Typography>

                    <div className="backstage-tour-dates-list">
                        {dates.map((concert) => (
                            <div
                                key={concert.id}
                                className="backstage-tour-date-row"
                                onClick={() => onSelectConcert?.(concert.id)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" || e.key === " ") {
                                        onSelectConcert?.(concert.id);
                                    }
                                }}
                            >
                                <div className="backstage-tour-date-info">
                                    <Typography variant="label" className="backstage-tour-date-day">
                                        {concert.dateLabel}
                                    </Typography>
                                    <Typography variant="label" className="backstage-tour-date-venue">
                                        {concert.venueName}
                                    </Typography>
                                </div>

                                <button
                                    type="button"
                                    className="backstage-tour-buy-btn"
                                    onClick={(e) => handleBuyClick(e, concert.ticketsUrl)}
                                >
                                    <Typography variant="label">Buy Tickets</Typography>
                                </button>
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </div>
    );
}

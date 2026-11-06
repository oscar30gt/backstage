"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import logoSmall from "../../../assets/logo/logo-small.png";
import logoFull from "../../../assets/logo/logo.png";
import { API } from "../../../lib/api/endpoints";
import "./page.css";

export interface ConcertDetailData {
    id: number;
    title: string;
    cityAndDateHeader: string;
    artistUsername: string;
    artistName: string;
    artistBio: string;
    genre: string;
    dateFormatted: string;
    startTime: string;
    endTime: string;
    startIso: string;
    minPrice: number | null;
    maxPrice: number | null;
    venueName: string;
    venueAddress: string;
    latitude: number | null;
    longitude: number | null;
    ticketsUrl: string;
    goingCount: string;
    bannerPic?: string;
    descriptionParagraphs: string[];
    priceZones: string[];
}

const MOCK_CONCERT: ConcertDetailData = {
    id: 1,
    title: "Saint Pablo Tour",
    cityAndDateHeader: "Chicago, Il - June 8",
    artistUsername: "kanyewest",
    artistName: "Kanye West",
    genre: "Hip-Hop/Rap",
    dateFormatted: "June 8, 2016",
    startTime: "8:00PM",
    endTime: "10:00PM",
    startIso: "2027-06-08T20:00:00Z",
    minPrice: 45,
    maxPrice: 140,
    venueName: "Soldier Field",
    venueAddress: "1410 Special Olympics Dr, Chicago, IL 60605, USA",
    latitude: 41.8623,
    longitude: -87.6167,
    ticketsUrl: "https://www.ticketmaster.com",
    goingCount: "4M",
    descriptionParagraphs: [
        "<Show Description> Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce non mauris ante. Mauris ultrices arcu sit amet aliquet sodales. Aenean luctus lacinia urna tempor pharetra. Praesent id mi vitae purus vulputate dignissim id et lacus. Maecenas et est sem. In in lorem et sapien elementum eleifend sed nec mi.",
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce non mauris ante. Mauris ultrices arcu sit amet aliquet sodales.",
    ],
    priceZones: [
        "Seated (Zone 1): 140$",
        "Seated (Zone 2): 110$",
        "Seated (Zone 3): 80$",
        "Seated (Zone 4): 45$",
        "Standing: 110$",
    ],
    artistBio:
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Fusce non mauris ante. Mauris ultrices arcu sit amet aliquet sodales. Aenean luctus lacinia urna tempor pharetra. Praesent id mi vitae purus vulputate dignissim id et lacus. Maecenas et est sem. In in lorem et sapien elementum eleifend sed nec mi.",
};

function formatFullDate(iso: string) {
    return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
    }).format(new Date(iso));
}

function formatShortDate(iso: string) {
    return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
    }).format(new Date(iso));
}

function formatTime(iso?: string | null) {
    if (!iso) return "";
    return new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        minute: "2-digit",
    }).format(new Date(iso));
}

export default function ConcertPage() {
    const params = useParams();
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
    const postIdParam = searchParams.get("postId");

    const [concert, setConcert] = useState<ConcertDetailData>(MOCK_CONCERT);
    const [loading, setLoading] = useState<boolean>(true);

    const [wannaGo, setWannaGo] = useState<boolean>(false);
    const [beenThere, setBeenThere] = useState<boolean>(false);
    const [rating, setRating] = useState<number>(0);
    const [hoverRating, setHoverRating] = useState<number>(0);
    const [showRatingModal, setShowRatingModal] = useState<boolean>(false);

    const [forcePastDemo, setForcePastDemo] = useState<boolean>(rawId === "2");
    const [menuOpen, setMenuOpen] = useState<boolean>(false);
    const [copied, setCopied] = useState<boolean>(false);

    useEffect(() => {
        const numericId = Number(rawId);
        if (!numericId || Number.isNaN(numericId)) {
            setLoading(false);
            return;
        }

        let active = true;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const apiAny = API as Record<string, any>;

        async function loadRealConcert() {
            try {
                let targetDate = null;
                let targetPost = null;

                if (typeof apiAny.getDate === "function") {
                    try {
                        const res = await apiAny.getDate(numericId);
                        targetDate = res.date ?? res;
                    } catch {
                        // Continuar buscando por postId
                    }
                }

                const postIdToTry = postIdParam ? Number(postIdParam) : (targetDate?.post ?? numericId);
                if (postIdToTry && typeof apiAny.getPost === "function") {
                    try {
                        const postRes = await apiAny.getPost(postIdToTry);
                        targetPost = postRes.post ?? postRes;
                    } catch {
                        // Continuar si no existe getPost
                    }
                }

                if (!targetDate && postIdToTry) {
                    const { dates } = await API.listPostDates(postIdToTry, { limit: 50 });
                    targetDate = dates.find((d: { id: number }) => d.id === numericId) ?? dates[0] ?? null;
                }

                if (!targetDate) {
                    setLoading(false);
                    return;
                }

                let venueObj = null;
                if (targetDate.venue) {
                    try {
                        const vRes = await API.getVenue(targetDate.venue);
                        venueObj = vRes.venue;
                    } catch {
                        // Recinto opcional
                    }
                }

                const ownerUsername = targetPost?.owner ?? targetDate?.owner ?? "";
                let artistProfile = null;
                let userProfile = null;

                if (ownerUsername) {
                    try {
                        if (typeof apiAny.getArtist === "function") {
                            const aRes = await apiAny.getArtist(ownerUsername);
                            artistProfile = aRes.artist ?? aRes;
                        }
                        if (typeof apiAny.getUser === "function") {
                            const uRes = await apiAny.getUser(ownerUsername);
                            userProfile = uRes.user ?? uRes;
                        }
                    } catch {
                        // Ignorar si falla perfil secundario
                    }
                }

                if (!active) return;

                const venueName = venueObj?.name ?? "Venue TBA";
                const shortDate = formatShortDate(targetDate.startTime);

                setConcert({
                    id: targetDate.id,
                    title: targetPost?.title ?? "Live Concert",
                    cityAndDateHeader: `${venueName} - ${shortDate}`,
                    artistUsername: ownerUsername || "artist",
                    artistName: userProfile?.name ?? (ownerUsername || "Artist"),
                    artistBio: artistProfile?.biography
                        ? artistProfile.biography.replace(/\\n/g, "\n").replace(/<br\s*\/?>/gi, "\n")
                        : "This artist has not added a biography yet.",
                    genre: targetPost?.genre ?? artistProfile?.genres?.[0] ?? "Live Music",
                    dateFormatted: formatFullDate(targetDate.startTime),
                    startTime: formatTime(targetDate.startTime),
                    endTime: formatTime(targetDate.endTime),
                    startIso: targetDate.startTime,
                    minPrice: targetDate.minPrice ?? null,
                    maxPrice: targetDate.maxPrice ?? null,
                    venueName,
                    venueAddress: venueName,
                    latitude: venueObj?.location?.lat ?? null,
                    longitude: venueObj?.location?.lng ?? null,
                    ticketsUrl: targetDate.ticketsUrl ?? "https://www.ticketmaster.com",
                    goingCount: String(targetDate.wannaGos ?? targetPost?.likes ?? 0),
                    bannerPic: targetPost?.bannerUrl ?? undefined,
                    descriptionParagraphs: targetPost?.description
                        ? targetPost.description.split("\n").filter(Boolean)
                        : ["No additional description provided for this show."],
                    priceZones: [],
                });
            } catch {
                // Mantiene MOCK_CONCERT si no existe en BD
            } finally {
                if (active) setLoading(false);
            }
        }

        void loadRealConcert();
        return () => {
            active = false;
        };
    }, [rawId, postIdParam]);

    const isPastByDate = new Date(concert.startIso).getTime() < Date.now();
    const isPastConcert = isPastByDate || forcePastDemo;

    const handlePrimaryAction = () => {
        if (isPastConcert) {
            if (!beenThere) {
                setShowRatingModal(true);
            } else {
                setBeenThere(false);
                setRating(0);
            }
        } else {
            setWannaGo((prev) => !prev);
        }
    };

    const handleSubmitRating = () => {
        setBeenThere(true);
        setShowRatingModal(false);
    };

    const handleShare = () => {
        if (typeof window !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(window.location.href).catch(() => {});
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
    };

    const mapQuery =
        concert.latitude !== null && concert.longitude !== null
            ? `${concert.latitude},${concert.longitude}`
            : encodeURIComponent(`${concert.venueName}, ${concert.venueAddress}`);
    const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

    const priceLabel =
        concert.minPrice !== null && concert.maxPrice !== null
            ? `${concert.minPrice}$ - ${concert.maxPrice}$`
            : concert.minPrice !== null
            ? `From ${concert.minPrice}$`
            : concert.maxPrice !== null
            ? `Up to ${concert.maxPrice}$`
            : "Free / TBA";

    const timeLabel = concert.endTime
        ? `${concert.startTime} - ${concert.endTime}`
        : concert.startTime || "TBA";

    if (loading) {
        return (
            <div className="backstage-concert-page" style={{ justifyContent: "center", alignItems: "center", height: "100vh", backgroundColor: "#000" }}>
                <p style={{ color: "rgba(255, 255, 255, 0.4)", fontFamily: "system-ui", fontSize: "0.85rem", letterSpacing: "0.5px", margin: 0 }}>
                    Loading ...
                </p>
            </div>
        );
    }
    return (
        <div className="backstage-concert-page">
            <header className="backstage-concert-hero">
                {concert.bannerPic ? (
                    <img
                        src={concert.bannerPic}
                        alt={concert.title}
                        className="backstage-concert-hero-img"
                    />
                ) : (
                    <div className="backstage-concert-hero-placeholder" />
                )}
                <div className="backstage-concert-hero-gradient" />

                <nav className="backstage-concert-topbar">
                    <Link
                        href="/"
                        className="backstage-concert-logo-btn"
                        aria-label="Volver al feed"
                    >
                        <Image
                            src={logoSmall}
                            alt="Backstage Logo"
                            className="backstage-logo-mobile"
                            priority
                        />
                        <Image
                            src={logoFull}
                            alt="Backstage Logo Completo"
                            className="backstage-logo-desktop"
                            priority
                        />
                    </Link>

                    <div className="backstage-concert-topbar-right">
                        <button
                            type="button"
                            className="backstage-concert-demo-toggle"
                            onClick={() => setForcePastDemo((prev) => !prev)}
                        >
                            {isPastConcert ? "Modo: Pasado" : "Modo: Futuro"}
                        </button>

                        <div className="backstage-concert-menu-wrapper">
                            <button
                                type="button"
                                className="backstage-concert-dots-btn"
                                onClick={() => setMenuOpen((prev) => !prev)}
                                aria-label="Más opciones"
                            >
                                <i className="ti ti-dots" aria-hidden="true" />
                            </button>

                            {menuOpen && (
                                <ul className="backstage-concert-dropdown">
                                    <li>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuOpen(false);
                                                router.push(`/u/${concert.artistUsername}`);
                                            }}
                                        >
                                            <i className="ti ti-user" aria-hidden="true" />
                                            <span>Ver perfil de {concert.artistName}</span>
                                        </button>
                                    </li>
                                    <li>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMenuOpen(false);
                                                alert("Concierto reportado.");
                                            }}
                                        >
                                            <i className="ti ti-flag" aria-hidden="true" />
                                            <span>Reportar concierto</span>
                                        </button>
                                    </li>
                                </ul>
                            )}
                        </div>
                    </div>
                </nav>

                <div className="backstage-concert-hero-titles">
                    <p className="backstage-concert-location-date">
                        {loading ? "Loading..." : concert.cityAndDateHeader}
                    </p>
                    <h1 className="backstage-concert-title">{concert.title}</h1>
                </div>
            </header>

            <main className="backstage-concert-content">
                <section className="backstage-concert-cta-section">
                    <div className="backstage-concert-cta-row">
                        <button
                            type="button"
                            className="backstage-concert-main-toggle"
                            data-active={
                                (!isPastConcert && wannaGo) || (isPastConcert && beenThere) || undefined
                            }
                            onClick={handlePrimaryAction}
                        >
                            {isPastConcert ? (
                                beenThere ? (
                                    <>
                                        <i className="ti ti-check" aria-hidden="true" />
                                        <span>I Was There! ({rating}★)</span>
                                    </>
                                ) : (
                                    <span>I Was There!</span>
                                )
                            ) : wannaGo ? (
                                <>
                                    <i className="ti ti-check" aria-hidden="true" />
                                    <span>Going!</span>
                                </>
                            ) : (
                                <span>Wanna Go!</span>
                            )}
                        </button>

                        <button
                            type="button"
                            className="backstage-concert-share-btn"
                            onClick={handleShare}
                            aria-label="Compartir concierto"
                        >
                            <i
                                className={copied ? "ti ti-check" : "ti ti-send"}
                                aria-hidden="true"
                            />
                        </button>
                    </div>

                    <span className="backstage-concert-going-stat">
                        {isPastConcert
                            ? `${concert.goingCount} Attended`
                            : `${concert.goingCount} Going`}
                    </span>
                </section>

                <section
                    className="backstage-concert-details-widget"
                    aria-label="Detalles del concierto"
                >
                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-microphone" aria-hidden="true" />
                        <span>{concert.artistName}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-calendar-event" aria-hidden="true" />
                        <span>{concert.dateFormatted}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-guitar-pick" aria-hidden="true" />
                        <span>{concert.genre}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-clock" aria-hidden="true" />
                        <span>{timeLabel}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-tag" aria-hidden="true" />
                        <span>{priceLabel}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-map-pin" aria-hidden="true" />
                        <span>{concert.venueName}</span>
                    </div>
                </section>

                <section className="backstage-concert-description">
                    {concert.descriptionParagraphs.map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                    ))}

                    {concert.priceZones.length > 0 && (
                        <ul className="backstage-concert-zones-list">
                            {concert.priceZones.map((zone, index) => (
                                <li key={index}>{zone}</li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className="backstage-concert-section">
                    <h2 className="backstage-concert-section-title">
                        About {concert.artistName}
                    </h2>
                    <p className="backstage-concert-bio-text">
                        {concert.artistBio}
                    </p>
                </section>

                <section className="backstage-concert-section">
                    <h2 className="backstage-concert-section-title">Getting There</h2>
                    <div className="backstage-concert-map-container">
                        <iframe
                            title={`Mapa de ${concert.venueName}`}
                            src={googleMapsEmbedUrl}
                            className="backstage-concert-map-iframe"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            allowFullScreen
                        />
                    </div>
                </section>
            </main>

            {!isPastConcert && concert.ticketsUrl && (
                <div className="backstage-concert-floating-buy-wrapper">
                    <a
                        href={concert.ticketsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="backstage-concert-buy-btn"
                    >
                        Buy Tickets
                    </a>
                </div>
            )}

            {showRatingModal && (
                <div
                    className="backstage-rating-overlay"
                    onClick={() => setShowRatingModal(false)}
                >
                    <div
                        className="backstage-rating-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="backstage-rating-title">
                            How was {concert.title}?
                        </h3>
                        <p className="backstage-rating-subtitle">
                            Rate your experience at {concert.venueName}
                        </p>

                        <div className="backstage-rating-stars">
                            {[1, 2, 3, 4, 5].map((star) => {
                                const active = (hoverRating || rating) >= star;
                                return (
                                    <button
                                        key={star}
                                        type="button"
                                        className="backstage-star-btn"
                                        data-active={active || undefined}
                                        onMouseEnter={() => setHoverRating(star)}
                                        onMouseLeave={() => setHoverRating(0)}
                                        onClick={() => setRating(star)}
                                        aria-label={`${star} estrellas`}
                                    >
                                        ★
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            className="backstage-rating-submit-btn"
                            disabled={rating === 0}
                            onClick={handleSubmitRating}
                        >
                            Save Review
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
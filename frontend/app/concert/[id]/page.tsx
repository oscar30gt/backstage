"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import "./page.css";
import Image from "next/image";
import logoSmall from "../../../assets/logo/logo-small.png";
import logoFull from "../../../assets/logo/logo.png";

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
    startIso: string; // Fecha ISO para distinguir si el concierto es pasado o futuro
    minPrice: number;
    maxPrice: number;
    venueName: string;
    venueAddress: string;
    latitude: number;
    longitude: number;
    ticketsUrl: string;
    goingCount: string;
    bannerPic?: string;
    descriptionParagraphs: string[];
    priceZones: string[];
}

// Datos simulados idénticos a la captura (Saint Pablo Tour)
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
    // Por defecto lo ponemos en el futuro para ver "Wanna Go!" y "Buy Tickets"
    // Si entras en /concert/2 o cambias el switch superior, verás el estado pasado ("Been" + Estrellas)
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

export default function ConcertPage() {
    const params = useParams();
    const router = useRouter();
    const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;

    // Comprobación real por fecha + soporte para probar estado pasado entrando en /concert/2
    const isPastByDate = new Date(MOCK_CONCERT.startIso).getTime() < Date.now();
    const [forcePastDemo, setForcePastDemo] = useState<boolean>(rawId === "2");
    const isPastConcert = isPastByDate || forcePastDemo;

    // Estados de interacción social ("wanna_go" y "been" en la BD)
    const [wannaGo, setWannaGo] = useState<boolean>(false);
    const [beenThere, setBeenThere] = useState<boolean>(false);
    const [rating, setRating] = useState<number>(0);
    const [hoverRating, setHoverRating] = useState<number>(0);
    const [showRatingModal, setShowRatingModal] = useState<boolean>(false);

    // Opciones del menú superior (...) y compartir
    const [menuOpen, setMenuOpen] = useState<boolean>(false);
    const [copied, setCopied] = useState<boolean>(false);

    const handlePrimaryAction = () => {
        if (isPastConcert) {
            // Si el concierto ya ha pasado, permite marcar "Been" y valorar de 1 a 5 estrellas
            if (!beenThere) {
                setShowRatingModal(true);
            } else {
                setBeenThere(false);
                setRating(0);
            }
        } else {
            // Si el concierto es futuro, alterna "Wanna Go!"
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

    // URL de Google Maps API Embed con la ubicación del recinto (Venue)
    const mapQuery = encodeURIComponent(
        `${MOCK_CONCERT.venueName}, ${MOCK_CONCERT.venueAddress}`
    );
    const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`;

    return (
        <div className="backstage-concert-page">
            {/* Cabecera superior con imagen y degradado hacia negro puro (#000) */}
            <header className="backstage-concert-hero">
                {MOCK_CONCERT.bannerPic ? (
                    <img
                        src={MOCK_CONCERT.bannerPic}
                        alt={MOCK_CONCERT.title}
                        className="backstage-concert-hero-img"
                    />
                ) : (
                    <div className="backstage-concert-hero-placeholder" />
                )}
                <div className="backstage-concert-hero-gradient" />

                {/* Barra de navegación flotante superior */}
                <nav className="backstage-concert-topbar">
                    <Link
                        href="/"
                        className="backstage-concert-logo-btn"
                        aria-label="Volver al feed"
                    >
                        {/* Logo pequeño (Ticket) visible solo en móvil */}
                        <Image
                            src={logoSmall}
                            alt="Backstage Logo"
                            className="backstage-logo-mobile"
                            priority
                        />
                        {/* Logo completo (BACKSTAGE) visible solo en PC */}
                        <Image
                            src={logoFull}
                            alt="Backstage Logo Completo"
                            className="backstage-logo-desktop"
                            priority
                        />
                    </Link>

                    <div className="backstage-concert-topbar-right">
                        {/* Botón auxiliar para que puedas alternar entre Concierto Futuro y Pasado en vivo */}
                        <button
                            type="button"
                            className="backstage-concert-demo-toggle"
                            onClick={() => setForcePastDemo((prev) => !prev)}
                            title="Cambiar entre vista previa y posterior al concierto"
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
                                                router.push(`/u/${MOCK_CONCERT.artistUsername}`);
                                            }}
                                        >
                                            <i className="ti ti-user" aria-hidden="true" />
                                            <span>Ver perfil de {MOCK_CONCERT.artistName}</span>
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

                {/* Títulos superpuestos sobre el final de la portada */}
                <div className="backstage-concert-hero-titles">
                    <p className="backstage-concert-location-date">
                        {MOCK_CONCERT.cityAndDateHeader}
                    </p>
                    <h1 className="backstage-concert-title">{MOCK_CONCERT.title}</h1>
                </div>
            </header>

            {/* Contenido principal del concierto */}
            <main className="backstage-concert-content">
                {/* Botón "Wanna Go!" (futuro) / "Been" (pasado) + Botón Compartir */}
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
                            ? `${MOCK_CONCERT.goingCount} Attended`
                            : `${MOCK_CONCERT.goingCount} Going`}
                    </span>
                </section>

                {/* Widget de Ficha Técnica (Details Widget) */}
                <section
                    className="backstage-concert-details-widget"
                    aria-label="Detalles del concierto"
                >
                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-microphone" aria-hidden="true" />
                        <span>{MOCK_CONCERT.artistName}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-calendar-event" aria-hidden="true" />
                        <span>{MOCK_CONCERT.dateFormatted}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-guitar-pick" aria-hidden="true" />
                        <span>{MOCK_CONCERT.genre}</span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-clock" aria-hidden="true" />
                        <span>
                            {MOCK_CONCERT.startTime} - {MOCK_CONCERT.endTime}
                        </span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-tag" aria-hidden="true" />
                        <span>
                            {MOCK_CONCERT.minPrice}$ - {MOCK_CONCERT.maxPrice}$
                        </span>
                    </div>

                    <div className="backstage-concert-detail-item">
                        <i className="ti ti-map-pin" aria-hidden="true" />
                        <span>{MOCK_CONCERT.venueName}</span>
                    </div>
                </section>

                {/* Descripción del concierto y precios por zona */}
                <section className="backstage-concert-description">
                    {MOCK_CONCERT.descriptionParagraphs.map((paragraph, index) => (
                        <p key={index}>{paragraph}</p>
                    ))}

                    <ul className="backstage-concert-zones-list">
                        {MOCK_CONCERT.priceZones.map((zone, index) => (
                            <li key={index}>{zone}</li>
                        ))}
                    </ul>
                </section>

                {/* Sección "About <Artist>" */}
                <section className="backstage-concert-section">
                    <h2 className="backstage-concert-section-title">
                        About {MOCK_CONCERT.artistName}
                    </h2>
                    <p className="backstage-concert-bio-text">
                        {MOCK_CONCERT.artistBio}
                    </p>
                </section>

                {/* Sección "Getting There" con Mapa embebido */}
                <section className="backstage-concert-section">
                    <h2 className="backstage-concert-section-title">Getting There</h2>
                    <div className="backstage-concert-map-container">
                        <iframe
                            title={`Mapa de ${MOCK_CONCERT.venueName}`}
                            src={googleMapsEmbedUrl}
                            className="backstage-concert-map-iframe"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            allowFullScreen
                        />
                    </div>
                </section>
            </main>

            {/* Botón flotante "Buy Tickets" (Solo se muestra si el concierto NO ha pasado) */}
            {!isPastConcert && (
                <div className="backstage-concert-floating-buy-wrapper">
                    <a
                        href={MOCK_CONCERT.ticketsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="backstage-concert-buy-btn"
                    >
                        Buy Tickets
                    </a>
                </div>
            )}

            {/* Modal de valoración de 1 a 5 estrellas (Para conciertos pasados al pulsar "I Was There!") */}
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
                            How was {MOCK_CONCERT.title}?
                        </h3>
                        <p className="backstage-rating-subtitle">
                            Rate your experience at {MOCK_CONCERT.venueName}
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
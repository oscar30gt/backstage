"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar } from "../components/avatar";
import { useProfile } from "../hooks/useProfile";
import type { UserRes } from "../lib/api/types";
import "./page.css";

import { TicketPost, TicketPostProps } from "../components/post/ticketPost";
import { TourPreviewModal, TourConcertDate } from "../components/post/tourPreviewModal";

/**
 * Avatar placed on top of the home page, which is a link to the user's profile,
 * or to the login page when not logged in.
 */
function HomeAvatar({ profile }: { profile: UserRes | null | undefined; }) {
    // While loading it isn't a link yet, so nobody lands on login by mistake
    if (profile === undefined) return <Avatar user={null} />;

    // Not logged in
    if (profile === null) return (
        <Link href="/login" aria-label="Log in">
            <Avatar user={null} />
        </Link>
    );

    // Logged in
    return (
        <Link href={`/u/${profile.username}`} aria-label="Go to profile">
            <Avatar user={profile} />
        </Link>
    );
}

// --- DATOS SIMULADOS PARA PROBAR LA INTERFAZ ---
const MOCK_POSTS: TicketPostProps[] = [
    {
        id: 1,
        title: "$ome $pecial $hows\nfor EU",
        owner: "drake",
        artistName: "Drake",
        themeColor: "#e2e2e2",
        datesCount: 24,
        commentsCount: "2.4K",
        likesCount: "4M",
        sharesCount: "267K",
        initialLiked: true,
    },
    {
        id: 2,
        title: "Motomami\nWorld Tour",
        owner: "rosalia",
        artistName: "Rosalía",
        themeColor: "#ef233c",
        datesCount: 1,
        singleDateLabel: "Palau Sant Jordi",
        commentsCount: "12K",
        likesCount: "1.2M",
        sharesCount: "50K",
        initialLiked: false,
    }
];

const MOCK_DATES: TourConcertDate[] = Array.from({ length: 12 }, (_, i) => ({
    id: i + 1,
    dateLabel: "June 01",
    venueName: "SoFi Stadium",
    ticketsUrl: "https://ticketmaster.com",
}));
// -------------------------------------------------

export default function FeedPage() {
    const [profile] = useProfile();
    
    // Estado para controlar qué post de tipo "Tour" está abierto en el modal
    const [selectedTour, setSelectedTour] = useState<TicketPostProps | null>(null);

    const handlePostClick = (post: TicketPostProps) => {
        if (post.datesCount && post.datesCount > 1) {
            setSelectedTour(post);
        } else {
            // Si es un concierto único, la memoria dice que redirige directamente a la página de concierto
            window.location.href = `/concert/${post.id}`;
        }
    };

    return (
        <div className="feed-layout">
            {/* Barra de navegación superior con buscador y avatar */}
            <header className="feed-topbar">
                <input 
                    type="search" 
                    className="feed-search-input" 
                    placeholder="Search concerts, artists, cities..." 
                />
                <HomeAvatar profile={profile} />
            </header>

            {/* Lista de posts (Scroll infinito) */}
            <main className="feed-scroll-container">
                {MOCK_POSTS.map((post) => (
                    <TicketPost
                        key={post.id}
                        {...post}
                        onSelect={() => handlePostClick(post)}
                    />
                ))}
            </main>

            {/* Modal de Tour (se abre al hacer clic en un post de varias fechas) */}
            {selectedTour && (
                <TourPreviewModal
                    post={selectedTour}
                    dates={MOCK_DATES}
                    onClose={() => setSelectedTour(null)}
                    onSelectConcert={(concertId) => {
                        window.location.href = `/concert/${concertId}`;
                    }}
                />
            )}
        </div>
    );
}
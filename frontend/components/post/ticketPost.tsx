"use client";

import React, { useState } from "react";
import { Typography } from "../typography";
import "./ticketPost.css";

/**
 * Value Object properties aligned with the `posts` table in PostgreSQL
 * plus computed social metrics for the UI.
 */
export interface TicketPostProps {

    /** Unique identifier of the post (`posts.id`). */
    id: number;

    /** Title of the announcement (`posts.title`). */
    title: string;

    /** Optional description (`posts.description`). */
    description?: string;

    /** Username of the artist who owns the post (`posts.owner`). */
    owner: string;

    /** Display name of the artist (e.g. `"Drake"`). Defaults to `owner` if omitted. */
    artistName?: string;

    /** Optional cover image URL (`posts.banner_pic`). When omitted, renders the neutral placeholder. */
    bannerPic?: string;

    /** Custom background color of the ticket (`posts.theme_color`). Defaults to `"#e2e2e2"`. */
    themeColor?: string;

    /** Musical genre (`posts.genre`). */
    genre?: string;

    /** Minimum age rating (`posts.age_rating`). */
    ageRating?: number;

    /** Whether comments are allowed on this post (`posts.comments_enabled`). */
    commentsEnabled?: boolean;

    /** Total number of concerts associated with this post (1 = Single Concert, >1 = Tour). */
    datesCount?: number;

    /** Formatted date or venue label when it is a single concert. */
    singleDateLabel?: string;

    /** Formatted comments count (e.g. `"2.4K"` or `2400`). */
    commentsCount?: string | number;

    /** Formatted likes count (e.g. `"4M"` or `4000000`). */
    likesCount?: string | number;

    /** Formatted shares count (e.g. `"267K"` or `267000`). */
    sharesCount?: string | number;

    /** Whether the current logged-in user has liked this post. */
    initialLiked?: boolean;

    /** Whether the current user has permission to delete this post (owner or admin). */
    canDelete?: boolean;

    /** Extra CSS classes. */
    className?: string;

    /** Renders the ticket without interactive controls, for previews. */
    interactive?: boolean;

    // Callbacks

    /** Triggered when clicking the ticket body (opens concert page or tour dates preview). */
    onSelect?: (postId: number) => void;

    /** Triggered when clicking the comment icon. */
    onCommentsClick?: (postId: number) => void;

    /** Triggered when toggling the like button. */
    onLikeToggle?: (postId: number, liked: boolean) => void;

    /** Triggered when clicking the share button. */
    onShareClick?: (postId: number) => void;

    /** Triggered when selecting "Ver perfil del artista" in the 3-dots menu. */
    onViewArtist?: (ownerUsername: string) => void;

    /** Triggered when selecting "Reportar post" in the 3-dots menu. */
    onReport?: (postId: number) => void;

    /** Triggered when selecting "Eliminar post" in the 3-dots menu. */
    onDelete?: (postId: number) => void;
}

/**
 * Backstage TicketPost component.
 * Renders an artist's concert or tour announcement styled like a real-life concert ticket.
 * Used identically across the main feed, artist profile, and tour dates preview modal.
 *
 * @example
 * <TicketPost
 *   id={1}
 *   title={"$ome $pecial $hows\nfor EU"}
 *   owner="drake"
 *   artistName="Drake"
 *   datesCount={24}
 *   commentsCount="2.4K"
 *   likesCount="4M"
 *   sharesCount="267K"
 *   initialLiked
 * />
 */
export function TicketPost({
    id,
    title,
    owner,
    artistName,
    bannerPic,
    themeColor = "#e2e2e2",
    commentsEnabled = true,
    datesCount = 24,
    singleDateLabel,
    commentsCount = "2.4K",
    likesCount = "4M",
    sharesCount = "267K",
    initialLiked = false,
    canDelete = false,
    className = "",
    interactive = true,
    onSelect,
    onCommentsClick,
    onLikeToggle,
    onShareClick,
    onViewArtist,
    onReport,
    onDelete,
}: TicketPostProps) {

    const [liked, setLiked] = useState<boolean>(initialLiked);
    const [menuOpen, setMenuOpen] = useState<boolean>(false);
    const [copiedFeedback, setCopiedFeedback] = useState<boolean>(false);

    const displayArtist = artistName || owner;
    const isTour = datesCount > 1;
    const subtitleText = `${isTour ? "Tour" : "Concert"} - ${displayArtist}`;
    const metaText = isTour
        ? `${datesCount} dates`
        : (singleDateLabel || "1 date");

    const classes = `backstage-ticket-post ${className}`.trim();

    const handleCardClick = () => {
        if (menuOpen) {
            setMenuOpen(false);
            return;
        }
        onSelect?.(id);
    };

    const handleOptionsToggle = (e: React.MouseEvent) => {
        if (!interactive) return;
        e.stopPropagation();
        setMenuOpen((prev) => !prev);
    };

    const handleLike = (e: React.MouseEvent) => {
        if (!interactive) return;
        e.stopPropagation();
        const nextLiked = !liked;
        setLiked(nextLiked);
        onLikeToggle?.(id, nextLiked);
    };

    const handleComments = (e: React.MouseEvent) => {
        if (!interactive) return;
        e.stopPropagation();
        if (!commentsEnabled) return;
        onCommentsClick?.(id);
    };

    const handleShare = (e: React.MouseEvent) => {
        if (!interactive) return;
        e.stopPropagation();
        if (typeof window !== "undefined" && navigator.clipboard) {
            const shareUrl = `${window.location.origin}/?post=${id}`;
            navigator.clipboard.writeText(shareUrl).catch(() => {});
        }
        setCopiedFeedback(true);
        setTimeout(() => setCopiedFeedback(false), 1600);
        onShareClick?.(id);
    };

    return (
        <article
            className={classes}
            style={{ "--ticket-theme": themeColor } as React.CSSProperties}
            data-clickable={Boolean(onSelect)}
            onClick={handleCardClick}
        >
            {/* Top semicircular notch */}
            <div className="backstage-ticket-notch" data-position="top" />

            {/* Top bar with 3-dots menu */}
            <div className="backstage-ticket-header">
                <div className="backstage-ticket-menu-wrapper">
                    {interactive ? <button
                        type="button"
                        className="backstage-ticket-options-btn"
                        onClick={handleOptionsToggle}
                        aria-label="Opciones del post"
                    >
                        <i className="ti ti-dots" aria-hidden="true" />
                    </button> : <span className="backstage-ticket-options-btn" aria-hidden="true">
                        <i className="ti ti-dots" />
                    </span>}

                    {menuOpen && (
                        <ul
                            className="backstage-ticket-dropdown"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <li>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onViewArtist?.(owner);
                                    }}
                                >
                                    <i className="ti ti-user" aria-hidden="true" />
                                    <Typography variant="label">{`Ver perfil de ${displayArtist}`}</Typography>
                                </button>
                            </li>
                            <li>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMenuOpen(false);
                                        onReport?.(id);
                                    }}
                                >
                                    <i className="ti ti-flag" aria-hidden="true" />
                                    <Typography variant="label">Reportar post</Typography>
                                </button>
                            </li>
                            {canDelete && (
                                <li>
                                    <button
                                        type="button"
                                        data-destructive="true"
                                        onClick={() => {
                                            setMenuOpen(false);
                                            onDelete?.(id);
                                        }}
                                    >
                                        <i className="ti ti-trash" aria-hidden="true" />
                                        <Typography variant="label">Eliminar post</Typography>
                                    </button>
                                </li>
                            )}
                        </ul>
                    )}
                </div>
            </div>

            {/* Cover media or grey placeholder */}
            <div className="backstage-ticket-media">
                {bannerPic ? (
                    <img
                        src={bannerPic}
                        alt={title}
                        className="backstage-ticket-image"
                    />
                ) : (
                    <div className="backstage-ticket-placeholder" />
                )}
            </div>

            {/* Ticket information & social bar */}
            <div className="backstage-ticket-body">
                <Typography variant="title" className="backstage-ticket-title">{title}</Typography>
                <Typography variant="caption" className="backstage-ticket-subtitle">{subtitleText}</Typography>
                <Typography variant="caption" className="backstage-ticket-meta">{metaText}</Typography>

                <div className="backstage-ticket-actions">
                    {/* Comments button */}
                    <button
                        type="button"
                        className="backstage-ticket-action-btn"
                        onClick={handleComments}
                        disabled={!interactive}
                        data-disabled={!commentsEnabled || undefined}
                        aria-label="Comentarios"
                    >
                        <i className="ti ti-message-2" aria-hidden="true" />
                        <Typography variant="label" className="backstage-ticket-action-stat">
                            {commentsEnabled ? String(commentsCount) : "Off"}
                        </Typography>
                    </button>

                    {/* Like button */}
                    <button
                        type="button"
                        className="backstage-ticket-action-btn"
                        onClick={handleLike}
                        disabled={!interactive}
                        data-liked={liked || undefined}
                        aria-label="Me gusta"
                    >
                        {liked ? (
                            <svg viewBox="0 0 24 24" width="22" height="22" stroke="var(--backstage-color-error, #d53327)" strokeWidth="1.8" fill="var(--backstage-color-error, #d53327)" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: "1px" }}>
                                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                            </svg>
                        ) : (
                            <i className="ti ti-heart" aria-hidden="true" />
                        )}
                        <Typography variant="label" className="backstage-ticket-action-stat">{String(likesCount)}</Typography>
                    </button>

                    {/* Share button */}
                    <button
                        type="button"
                        className="backstage-ticket-action-btn"
                        onClick={handleShare}
                        disabled={!interactive}
                        aria-label="Compartir"
                    >
                        <i className="ti ti-send" aria-hidden="true" />
                        <Typography variant="label" className="backstage-ticket-action-stat">
                            {copiedFeedback ? "Copied!" : String(sharesCount)}
                        </Typography>
                    </button>
                </div>
            </div>

            {/* Bottom semicircular notch */}
            <div className="backstage-ticket-notch" data-position="bottom" />
        </article>
    );
}

'use client';

import { useParams, useRouter } from "next/navigation";
import { Add01Icon, AlertCircleIcon, CheckmarkCircle02Icon, SentIcon, Settings02Icon, UserWarning01Icon } from "@hugeicons/core-free-icons";
import { Avatar } from "../../../components/avatar";
import { Header } from "../../../components/layout/header/header";
import { HeaderButton } from "../../../components/layout/header/headerButton";
import { useProfile } from "../../../hooks/useProfile";
import { HeaderMenu } from "../../../components/layout/header/headerMenu";
import { Menu } from "../../../components/menu/menu";
import { shareLink } from "../../../lib/share";
import { useState } from "react";
import { Notification } from "../../../components/notification/notification";
import { Typography } from "../../../components/typography";
import { API, ApiError } from "../../../lib/api/endpoints";
import { errorMessage } from "../../login/flow";
import "./page.css";
import { FollowingSection } from "./components/followingSection";
import { LikedPostsSection } from "./components/likedPostsSection";
import { useArtistProfile } from "./hooks/useArtistProfile";
import { ArtistProfile } from "./components/artistProfile";

/** Reasons offered when reporting a user, sent as the report's reason. */
const REPORT_REASONS = [
    "Offensive Content",
    "Spam or Scam",
    "Fake Account or Impersonation",
    "Harassment or Bullying",
    "Other",
];

/** Clear message for the errors a report can run into, the rest keep the backend's message. */
function reportError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to report users";
        if (e.status === 404) return "This user no longer exists";
        if (e.status === 409) return "You already reported this user";
    }
    return errorMessage(e);
}

/**
 * Public profile of a non-artist user, `/u/:username`. On your own profile the header
 * has a gear that leads to the settings (`/u/:username/settings`).
 *
 * Mobile first. Following and Liked Posts come in later phases.
 */
export default function ProfilePage() {
    const { username } = useParams<{ username: string }>();
    const router = useRouter();
    // undefined while loading, null when there's no such user
    const [profile] = useProfile(username);
    // The logged in user, to know whether this profile is theirs
    const [me] = useProfile();
    const artist = useArtistProfile(username);
    // `null` means logged out, while `undefined` means the session is still loading.
    // Public following must remain visible when there is no logged-in user.
    const isOwn = profile && me !== undefined ? (me ? me.username === profile.username : false) : undefined;
    // Whether the report reasons are shown, and how the report went once sent.
    // Hooks must come before the early returns below
    const [reporting, setReporting] = useState(false);
    const [reportResult, setReportResult] = useState<{ label: string; failed: boolean } | null>(null);

    /** Shares the link to this profile. */
    async function shareProfile() {
        if (!profile) return;
        try {
            const result = await shareLink(`${window.location.origin}/u/${profile.username}`, profile.name);
            // With the share sheet the device already gives feedback, a copy needs ours
            // if (result === "copied") toast("Link copied", { level: "success", icon: CheckmarkCircle02Icon });
        } catch (e) {
            console.error("Couldn't share the profile:", e);
            // toast("Couldn't share the profile", { level: "error", icon: AlertCircleIcon });
        }
    }

    /** Shows the report reasons. Reporting needs a session, so without one it goes to the login. */
    function openReport() {
        if (me === null) router.push("/login");
        else setReporting(true);
    }

    /** Sends the report with the picked reason, then says how it went. */
    async function report(reason: string) {
        if (!profile) return;
        try {
            await API.reportUser(profile.username, { reason });
            setReportResult({ label: `@${profile.username} has been reported`, failed: false });
        } catch (e) {
            setReportResult({ label: reportError(e), failed: true });
        }
    }

    if (profile === undefined) return <main id="user-profile">
        <Header />
        <Typography className="status">Loading...</Typography>
    </main>;

    if (profile === null) return <main id="user-profile">
        <Header />
        <Typography className="status">User not found</Typography>
    </main>;

    if (artist) return <main id="user-profile" className="artist-page">
        <ArtistProfile
            artist={artist}
            profile={profile}
            me={me}
            headerMenu={me === undefined ? null : isOwn
            ? <>
                {artist && <HeaderButton icon={Add01Icon} label="New post" href={`/u/${profile.username}/new`} />}
                <HeaderButton icon={Settings02Icon} label="Settings" href={`/u/${profile.username}/settings`} />
            </>
                : <HeaderMenu label="More options">
                    <Menu.Item icon={SentIcon} onSelect={shareProfile}>Share Profile</Menu.Item>
                    <Menu.Item icon={UserWarning01Icon} onSelect={openReport}>Report User</Menu.Item>
                </HeaderMenu>}
        />
    </main>;

    return <main id="user-profile">
        <Header>
            {/* While we don't know who is looking, nothing: otherwise the "..." would flash before the gear */}
            {me === undefined ? null : isOwn
                ? <HeaderButton icon={Settings02Icon} label="Settings" href={`/u/${profile.username}/settings`} />
                : <HeaderMenu label="More options">
                    <Menu.Item icon={SentIcon} onSelect={shareProfile}>Share Profile</Menu.Item>
                    <Menu.Item icon={UserWarning01Icon} onSelect={openReport}>Report User</Menu.Item>
                </HeaderMenu>}
        </Header>

        <section className="identity">
            <Avatar user={profile} size="large" />
            <Typography variant="headline" align="center">{profile.name}</Typography>
            <Typography variant="caption" bold align="center" className="username">{`@${profile.username}`}</Typography>
        </section>

        <FollowingSection isOwn={isOwn} username={profile.username} />
        <LikedPostsSection isOwn={isOwn} username={profile.username} />

        {reporting && <Notification
            label={`Why are you reporting @${profile.username}?`}
            modal
            buttons={[
                ...REPORT_REASONS.map((reason) => ({ label: reason, onClick: () => report(reason) })),
                { label: "Cancel", hierarchy: "secondary" as const },
            ]}
            onClose={() => setReporting(false)}
        />}

        {reportResult && <Notification
            label={reportResult.label}
            icon={reportResult.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
            destructive={reportResult.failed}
            onClose={() => setReportResult(null)}
        />}
    </main>;
}
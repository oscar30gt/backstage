'use client';

import { useParams, useRouter } from "next/navigation";
import { Avatar } from "../../../components/avatar";
import { Header } from "../../../components/layout/header/header";
import { HeaderButton } from "../../../components/layout/header/headerButton";
import { useProfile } from "../../../hooks/useProfile";
import { HeaderMenu } from "../../../components/layout/header/headerMenu";
import { Menu } from "../../../components/menu/menu";
import { shareLink } from "../../../lib/share";
import { useState } from "react";
import { Button } from "../../../components/button";
import { Modal } from "../../../components/modal/modal";
import { ReportForm } from "./components/reportForm";
import { useToast } from "../../../components/toast/toastContext";
import "./page.css";
import { FollowingSection } from "./components/followingSection";
import { LikedPostsSection } from "./components/likedPostsSection";

/**
 * Public profile of a non-artist user, `/u/:username`. On your own profile the header
 * has a gear that leads to the settings (`/u/:username/settings`).
 *
 * Mobile first. Following and Liked Posts come in later phases.
 */
export default function ProfilePage() {
    const { username } = useParams<{ username: string }>();
    const router = useRouter();
    const toast = useToast();
    // undefined while loading, null when there's no such user
    const [profile] = useProfile(username);
    // The logged in user, to know whether this profile is theirs
    const [me] = useProfile();
    const isOwn = profile && me ? me.username === profile.username : undefined;
    // Whether the report form is open. Hooks must come before the early returns below
    const [reporting, setReporting] = useState(false);

    /** Shares the link to this profile. */
    async function shareProfile() {
        if (!profile) return;
        try {
            const result = await shareLink(`${window.location.origin}/u/${profile.username}`, profile.name);
            // With the share sheet the device already gives feedback, a copy needs ours
            if (result === "copied") toast("Link copied", { level: "success", icon: "checkmark-circle-02" });
        } catch (e) {
            console.error("Couldn't share the profile:", e);
            toast("Couldn't share the profile", { level: "error", icon: "alert-circle" });
        }
    }

    /** Opens the report form. Reporting needs a session, so without one it goes to the login. */
    function openReport() {
        if (me === null) router.push("/login");
        else setReporting(true);
    }

    if (profile === undefined) return <main id="user-profile">
        <Header />
        <p className="status">Loading...</p>
    </main>;

    if (profile === null) return <main id="user-profile">
        <Header />
        <p className="status">User not found</p>
    </main>;

    return <main id="user-profile">
        <Header>
            {/* While we don't know who is looking, nothing: otherwise the "..." would flash before the gear */}
            {me === undefined ? null : isOwn
                ? <HeaderButton icon="settings-02" label="Settings" href={`/u/${profile.username}/settings`} />
                : <HeaderMenu label="More options">
                    <Menu.Item icon="sent" onSelect={shareProfile}>Share Profile</Menu.Item>
                    <Menu.Item icon="user-warning-01" onSelect={openReport}>Report User</Menu.Item>
                    <Menu.Item icon="unavailable" onSelect={() => console.log("Block user")}>Block @{profile.username}</Menu.Item>
                </HeaderMenu>}
        </Header>

        <section className="identity">
            <Avatar user={profile} size="xlarge" />
            <h1>{profile.name}</h1>
            <p className="username">@{profile.username}</p>
        </section>

        <FollowingSection isOwn={isOwn} />
        <LikedPostsSection isOwn={isOwn} profileName={profile.name} />

        <Modal open={reporting} onClose={() => setReporting(false)} title={`Report @${profile.username}`}>
            <ReportForm
                username={profile.username}
                onSent={() => {
                    setReporting(false);
                    toast(`@${profile.username} has been reported`, { level: "success", icon: "checkmark-circle-02" });
                }}
                onCancel={() => setReporting(false)}
            />
        </Modal>
    </main>;
}
"use client";

import "./page.css";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { NavigationView } from "@/components/navigation";
import { useIsAdmin, useIsArtist } from "@/contexts/session-context";
import { errorMessage } from "@/lib/errors";
import { Authentication } from "@/lib/supabase/authentication";

import { useOwnerOnly } from "../_hooks/useOwnerOnly";
import { AccountSettings } from "./_components/account-settings/AccountSettings";
import { ArtistProfileSettings } from "./_components/artist-profile-settings/ArtistProfileSettings";
import { ArtistRequestsSettings } from "./_components/ArtistRequestsSettings";
import { BlockedUsersSettings } from "./_components/blocked-users-settings/BlockedUsersSettings";
import { ControlPanelSettings } from "./_components/ControlPanelSettings";
import { HelpSettings } from "./_components/help-settings/HelpSettings";
import { LinkedAccountsSettings } from "./_components/LinkedAccountsSettings";
import { MetricsSettings } from "./_components/MetricsSettings";
import { PasswordSettings } from "./_components/PasswordSettings";
import { PostEngagementSettings } from "./_components/post-engagement-settings/PostEngagementSettings";
import { PrivacySettings } from "./_components/PrivacySettings";
import { ReportsSettings } from "./_components/reports-settings/ReportsSettings";
import { SettingsHome } from "./_components/SettingsHome";
import { UsersSettings } from "./_components/UsersSettings";

/**
 * Settings of the logged in user, `/u/:username/settings`. Each section is a page of a
 * `NavigationView`, kept in the URL: `?page=account`. Nothing waits for data: the home page
 * shows straight away, and each page loads what it needs with its own skeleton. The account
 * comes from `SessionProvider`, already loaded when coming from another page. The Test page
 * holds the email form and the component tests. On desktop, the home page is a sidebar, with
 * the Account page next to it until another one is opened.
 *
 * Only for the owner: without a session it goes to the login, and on someone else's
 * settings it goes to the user's own.
 */
export default function Page() {

    const { username } = useParams<{ username: string; }>();

    // Roles: undefined while the account loads, false when nobody is logged in
    const admin = useIsAdmin();
    const artist = useIsArtist();
    const [error, setError] = useState("");
    const [passwordError, setPasswordError] = useState("");

    // Coming back from linking Google or Spotify, from confirming it's them with one of them
    // (to the Password page, which shows its errors), or from an email change link.
    // Only once per page load, even if React runs the effect twice (Strict Mode)
    const [finished, setFinished] = useState(false);
    const started = useRef(false);
    useEffect(() => {
        if (started.current) return;
        started.current = true;

        const page = new URLSearchParams(window.location.search).get("page") ?? "";
        const show = page.split("/").at(-1) === "set-password" ? setPasswordError : setError;
        Authentication.finishExternalLogIn()
            .catch((e) => show(errorMessage(e)))
            .finally(() => setFinished(true));
    }, []);

    // Settings are private: everybody else is sent where they belong. The pages don't wait
    // for it, they only ever show the logged in user's own data
    useOwnerOnly(username, "settings", { wait: !finished });

    // Pages of a role are kept while the roles load, so a link to one opens it straight away.
    // Once known, only for their roles: for anyone else, a link to them opens the settings instead
    const isAdmin = admin ?? true;
    const isArtist = artist ?? true;

    return (
        <div id="settings-page">
            <NavigationView root="settings" sidebarDefault="account" exitHref={`/u/${username}`} pages={{
                settings: { title: "Settings", content: <SettingsHome error={error} isAdmin={!!admin} isArtist={!!artist} /> },
                account: { title: "Account", content: <AccountSettings /> },
                "set-password": { title: "Set Password", content: <PasswordSettings returnError={passwordError} /> },
                "linked-accounts": { title: "Linked Accounts", content: <LinkedAccountsSettings /> },
                privacy: { title: "Privacy and Security", content: <PrivacySettings /> },
                "blocked-users": { title: "Blocked Users", content: <BlockedUsersSettings /> },
                ...isAdmin && {
                    "control-panel": { title: "Control Panel", content: <ControlPanelSettings /> },
                    reports: { title: "Reports", content: <ReportsSettings /> },
                    "artist-requests": { title: "Artist Requests", content: <ArtistRequestsSettings /> },
                    users: { title: "Users", content: <UsersSettings /> },
                },
                ...isArtist && {
                    "artist-profile": { title: "Artist Profile", content: <ArtistProfileSettings /> },
                    metrics: { title: "Metrics", content: <MetricsSettings /> },
                    "post-engagement": { title: "Post Engagement", content: <PostEngagementSettings /> },
                },
                help: { title: "Help", content: <HelpSettings /> },
            }} />
        </div>
    );
}

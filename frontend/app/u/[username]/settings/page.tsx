'use client';

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { FormError } from "../../../../components/forms/formError";
import { Header } from "../../../../components/layout/header/header";
import { HeaderLogo } from "../../../../components/layout/header/headerLogo";
import { NavigationView } from "../../../../components/navigation/navigationView";
import { Typography } from "../../../../components/typography";
import { useProfile } from "../../../../hooks/useProfile";
import { Authentication, AuthUser } from "../../../../lib/supabase/authentication";
import { errorMessage } from "../../../login/flow";
import { AccessibilityPage } from "./pages/accessibility";
import { AccountPage } from "./pages/account";
import { AppearancePage } from "./pages/appearance";
import { BlockedUsersPage } from "./pages/blockedUsers";
import { ArtistProfilePage } from "./pages/artistProfile";
import { ControlPanelPage } from "./pages/controlPanel";
import { HelpPage } from "./pages/help";
import { SettingsHome } from "./pages/home";
import { LinkedAccountsPage } from "./pages/linkedAccounts";
import { MetricsPage } from "./pages/metrics";
import { PasswordPage } from "./pages/password";
import { PrivacyPage } from "./pages/privacy";
import { TestPage } from "./pages/test";
import { SettingsContext, useSettingsStore } from "./settingsContext";
import "./page.css";

/**
 * Settings of the logged in user, `/u/:username/settings`. Each section is a page of a
 * `NavigationView`, kept in the URL: `?page=account`. The settings are loaded once here, for
 * every page, and given to them through `SettingsContext`. The Test page holds the email
 * form and the component tests.
 *
 * Only for the owner: without a session it goes to the login, and on someone else's
 * settings it goes to the user's own.
 */
export default function SettingsPage() {
    const { username } = useParams<{ username: string; }>();
    const router = useRouter();

    // undefined while loading, null when nobody is logged in
    const [me, updateMe] = useProfile();
    // The logged in account, for its email and login options
    const [account, setAccount] = useState<AuthUser | null>(null);
    const [error, setError] = useState("");

    // Coming back from linking Google or Spotify, or from an email change link.
    // Only once per page load, even if React runs the effect twice (Strict Mode)
    const [finished, setFinished] = useState(false);
    const started = useRef(false);
    useEffect(() => {
        if (started.current) return;
        started.current = true;

        Authentication.finishExternalLogIn()
            .catch((e) => setError(errorMessage(e)))
            .finally(() => setFinished(true));
    }, []);

    // Settings are private: send everybody else where they belong
    useEffect(() => {
        if (!finished || me === undefined) return;
        if (me === null) router.replace("/login");
        else if (me.username !== username) router.replace(`/u/${me.username}/settings`);
    }, [finished, me, username, router]);

    const isOwn = finished && !!me && me.username === username;

    // Read once finished, so it already includes a just linked login option
    useEffect(() => {
        if (!isOwn) return;
        let current = true;
        Authentication.getCurrentUser().then((user) => { if (current) setAccount(user); });
        return () => { current = false; };
    }, [isOwn]);

    const { store: settings, error: settingsError } = useSettingsStore(isOwn);

    if (!isOwn || !me || !account || !settings) return <div id="user-settings">
        <Header><HeaderLogo /></Header>
        <main>
            <FormError message={error || settingsError} />
            {!error && !settingsError && <Typography>Loading...</Typography>}
        </main>
    </div>;

    return <div id="user-settings"><SettingsContext.Provider value={settings}>
        <NavigationView root="settings" exitHref={`/u/${me.username}`} pages={{
            settings: { title: "Settings", content: <SettingsHome error={error} isAdmin={me.isAdmin} isArtist={me.isArtist} /> },
            account: {
                title: "Account",
                content: <AccountPage me={me} email={account.email} onEdit={(changes) => updateMe((prev) => ({ ...prev, ...changes }))} />,
            },
            "set-password": { title: "Set Password", content: <PasswordPage /> },
            "linked-accounts": { title: "Linked Accounts", content: <LinkedAccountsPage providers={account.providers} /> },
            privacy: { title: "Privacy and Security", content: <PrivacyPage /> },
            "blocked-users": { title: "Blocked Users", content: <BlockedUsersPage /> },
            accessibility: { title: "Accessibility", content: <AccessibilityPage /> },
            appearance: { title: "Appearance", content: <AppearancePage /> },
            // Only for their roles: for anyone else, a link to them opens the settings instead
            ...me.isAdmin && { "control-panel": { title: "Control Panel", content: <ControlPanelPage /> } },
            ...me.isArtist && {
                "artist-profile": { title: "Artist Profile", content: <ArtistProfilePage /> },
                metrics: { title: "Metrics", content: <MetricsPage /> },
            },
            help: { title: "Help", content: <HelpPage /> },
            test: { title: "Test", content: <TestPage account={account} /> },
        }} />
    </SettingsContext.Provider></div>;
}

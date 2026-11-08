"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { PageStatus } from "../../../../components/layout/pageStatus";
import { NavigationSkeleton } from "../../../../components/navigation/navigationSkeleton";
import { NavigationView } from "../../../../components/navigation/navigationView";
import { useProfile } from "../../../../hooks/useProfile";
import { errorMessage } from "../../../../lib/errors";
import { Authentication, AuthUser } from "../../../../lib/supabase/authentication";
import { useOwnerOnly } from "../_hooks/useOwnerOnly";
import { AccessibilitySettings } from "./_components/accessibilitySettings";
import { AccountSettings } from "./_components/accountSettings";
import { AppearanceSettings } from "./_components/appearanceSettings";
import { ArtistProfileSettings } from "./_components/artistProfileSettings";
import { BlockedUsersSettings } from "./_components/blockedUsersSettings";
import { ControlPanelSettings } from "./_components/controlPanelSettings";
import { HelpSettings } from "./_components/helpSettings";
import { LinkedAccountsSettings } from "./_components/linkedAccountsSettings";
import { MetricsSettings } from "./_components/metricsSettings";
import { PasswordSettings } from "./_components/passwordSettings";
import { PrivacySettings } from "./_components/privacySettings";
import { SettingsHome } from "./_components/settingsHome";
import { SettingsSkeleton } from "./_components/settingsSkeleton";
import { SettingsContext, useSettingsStore } from "./_hooks/useSettings";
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
export default function Page() {

    const { username } = useParams<{ username: string; }>();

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

    // Settings are private: everybody else is sent where they belong
    const isOwn = useOwnerOnly(me, username, "settings", { wait: !finished });

    // Read once finished, so it already includes a just linked login option
    useEffect(() => {
        if (!isOwn) return;
        let current = true;
        Authentication.getCurrentUser().then((user) => { if (current) setAccount(user); });
        return () => { current = false; };
    }, [isOwn]);

    const { store: settings, error: settingsError } = useSettingsStore(isOwn);

    // Until everything is loaded, an error takes the place of the page (once loaded, the home page shows it)
    if (!isOwn || !me || !account || !settings) return <div id="settings-page">
        {error || settingsError
            ? <PageStatus message="" error={error || settingsError} />
            : <NavigationSkeleton label="Loading settings">
                <SettingsSkeleton />
            </NavigationSkeleton>}
    </div>;

    return <div id="settings-page">
        <SettingsContext.Provider value={settings}>
            <NavigationView root="settings" exitHref={`/u/${me.username}`} pages={{
                settings: { title: "Settings", content: <SettingsHome error={error} isAdmin={me.isAdmin} isArtist={me.isArtist} /> },
                account: {
                    title: "Account",
                    content: <AccountSettings me={me} email={account.email} onEdit={(changes) => updateMe((prev) => ({ ...prev, ...changes }))} />,
                },
                "set-password": { title: "Set Password", content: <PasswordSettings /> },
                "linked-accounts": { title: "Linked Accounts", content: <LinkedAccountsSettings providers={account.providers} /> },
                privacy: { title: "Privacy and Security", content: <PrivacySettings /> },
                "blocked-users": { title: "Blocked Users", content: <BlockedUsersSettings /> },
                accessibility: { title: "Accessibility", content: <AccessibilitySettings /> },
                appearance: { title: "Appearance", content: <AppearanceSettings /> },
                // Only for their roles: for anyone else, a link to them opens the settings instead
                ...me.isAdmin && { "control-panel": { title: "Control Panel", content: <ControlPanelSettings /> } },
                ...me.isArtist && {
                    "artist-profile": { title: "Artist Profile", content: <ArtistProfileSettings /> },
                    metrics: { title: "Metrics", content: <MetricsSettings /> },
                },
                help: { title: "Help", content: <HelpSettings /> },
            }} />
        </SettingsContext.Provider>
    </div>;
}

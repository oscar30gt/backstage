'use client';

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CheckmarkCircle02Icon, UnavailableIcon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../components/buttons/button";
import { FormError } from "../../../../components/forms/formError";
import { Header } from "../../../../components/layout/header/header";
import { Notification } from "../../../../components/notification/notification";
import { Typography } from "../../../../components/typography";
import { useProfile } from "../../../../hooks/useProfile";
import { Authentication, AuthUser } from "../../../../lib/supabase/authentication";
import { errorMessage } from "../../../login/flow";
import { ArtistRequest } from "./components/artistRequest";
import { AvatarForm } from "./components/avatarForm";
import { CredentialsForm } from "./components/credentialsForm";
import { DeleteAccountButton } from "./components/deleteAccountButton";
import { LoginOptions } from "./components/loginOptions";
import "./page.css";

/**
 * Account settings of the logged in user, `/u/:username/settings`: log out, ask to be an
 * artist, change or remove the picture, change email and password, add Google or Spotify
 * as login options, and delete the account.
 *
 * Only for the owner: without a session it goes to the login, and on someone else's
 * settings it goes to the user's own.
 *
 * Temporary, unstyled page: it will be redesigned (see the Settings section of the prototype).
 */
export default function SettingsPage() {
    const { username } = useParams<{ username: string; }>();
    const router = useRouter();

    // undefined while loading, null when nobody is logged in
    const [me, updateMe] = useProfile();
    // The logged in account, for its email and login options
    const [account, setAccount] = useState<AuthUser | null>(null);
    const [error, setError] = useState("");
    // Temporary: which notification the test buttons are showing
    const [testNotification, setTestNotification] = useState<string | null>(null);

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

    async function logOut() {
        await Authentication.logOut();
        router.push("/");
    }

    if (!isOwn || !me || !account) return <main id="user-settings">
        <Header />
        <FormError message={error} />
        {!error && <Typography>Loading...</Typography>}
    </main>;

    return <main id="user-settings">
        <Header />
        <Button label="Back to profile" style="secondary" size="medium" icon="arrow-left" href={`/u/${me.username}`} />
        <FormError message={error} />

        <Button label="Log out" style="secondary" size="medium" onClick={logOut} />

        <ArtistRequest />

        <Typography variant="title">Profile picture</Typography>
        <AvatarForm
            avatarUrl={me.avatarUrl}
            onSave={(avatarUrl) => updateMe((prev) => ({ ...prev, avatarUrl }))}
        />

        <Typography variant="title">Email and password</Typography>
        <CredentialsForm email={account.email} />

        <Typography variant="title">Login options</Typography>
        <LoginOptions providers={account.providers} />

        <Typography variant="title">Delete account</Typography>
        <DeleteAccountButton />

        {/* Temporary: every kind of notification, for testing */}
        <Typography variant="title">Notifications (test)</Typography>
        {["Message", "Destructive message", "With buttons", "Confirmation modal", "Select modal", "Destructive modal"].map((name) =>
            <Button key={name} label={name} style="secondary" size="medium" onClick={() => setTestNotification(name)} />
        )}

        <Typography variant="title">Button Variants</Typography>
        <div>
            <Button label="Primary" style="primary" size="large" />
            <Button label="Secondary" style="secondary" size="large" />
            <Button label="Destructive" style="primary" size="large" destructive />
                      <Button label="Primary" style="primary" size="medium" />
            <Button label="Secondary" style="secondary" size="medium" />
            <Button label="Destructive" style="primary" size="medium" destructive />
                      <Button label="Primary" style="primary" size="small" />
            <Button label="Secondary" style="secondary" size="small" />
            <Button label="Destructive" style="primary" size="small" destructive />
        </div>

        {testNotification === "Message" && <Notification
            label="Link copied"
            icon={CheckmarkCircle02Icon}
            onClose={() => setTestNotification(null)}
        />}

        {testNotification === "Destructive message" && <Notification
            label="@user123 has been blocked"
            icon={UnavailableIcon}
            destructive
            onClose={() => setTestNotification(null)}
        />}

        {testNotification === "With buttons" && <Notification
            label="Post deleted"
            buttons={[{ label: "Undo", hierarchy: "secondary" }, { label: "OK" }]}
            onClose={() => setTestNotification(null)}
        />}

        {testNotification === "Confirmation modal" && <Notification
            label="Are you sure you want to log out?"
            modal
            buttons={[{ label: "Cancel", hierarchy: "secondary" }, { label: "Log Out" }]}
            onClose={() => setTestNotification(null)}
        />}

        {testNotification === "Select modal" && <Notification
            label="Why are you reporting this user?"
            modal
            buttons={[
                { label: "Offensive Content" },
                { label: "Spam or Scam" },
                { label: "Fake Account or Impersonation" },
                { label: "Other" },
                { label: "Cancel", hierarchy: "secondary" },
            ]}
            onClose={() => setTestNotification(null)}
        />}

        {testNotification === "Destructive modal" && <Notification
            label="Delete your account? This can't be undone."
            destructive
            modal
            buttons={[{ label: "Cancel", hierarchy: "secondary" }, { label: "Delete" }]}
            onClose={() => setTestNotification(null)}
        />}
    </main>;
}
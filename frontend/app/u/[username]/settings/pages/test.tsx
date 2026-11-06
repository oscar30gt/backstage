import { useState } from "react";
import { CheckmarkCircle02Icon, TestTube01Icon, UnavailableIcon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../../components/buttons/button";
import { Toggle } from "../../../../../components/forms/toggle";
import { NavigationLink } from "../../../../../components/navigation/navigationLink";
import { Notification } from "../../../../../components/notification/notification";
import { Typography } from "../../../../../components/typography";
import type { UserRes } from "../../../../../lib/api/types";
import type { AuthUser } from "../../../../../lib/supabase/authentication";
import { ArtistRequest } from "../components/artistRequest";
import { AvatarForm } from "../components/avatarForm";
import { CredentialsForm } from "../components/credentialsForm";
import { DeleteAccountButton } from "../components/deleteAccountButton";
import { LoginOptions } from "../components/loginOptions";

/** Props of `TestPage`. */
export interface TestPageProps {
    /** Profile of the logged in user. */
    me: UserRes;
    /** The logged in account, for its email and login options. */
    account: AuthUser;
    /** Saves a new picture, see `AvatarFormProps.onSave`. */
    onSaveAvatar: (avatarUrl: string | null) => Promise<unknown>;
}

/**
 * Temporary page of the settings with what isn't in its own section yet: the account forms,
 * every kind of notification, the button variants and the toggles. It also opens itself again, to try
 * nested pages.
 */
export function TestPage({ me, account, onSaveAvatar }: TestPageProps) {
    // Which notification the test buttons are showing
    const [testNotification, setTestNotification] = useState<string | null>(null);
    // State of the test toggles
    const [toggleOn, setToggleOn] = useState(true);
    const [toggleOff, setToggleOff] = useState(false);

    return <div className="settings-test">
        <NavigationLink to="test" icon={TestTube01Icon}>Nested test</NavigationLink>

        <ArtistRequest />

        <Typography variant="title">Profile picture</Typography>
        <AvatarForm avatarUrl={me.avatarUrl} onSave={onSaveAvatar} />

        <Typography variant="title">Email and password</Typography>
        <CredentialsForm email={account.email} />

        <Typography variant="title">Login options</Typography>
        <LoginOptions providers={account.providers} />

        <Typography variant="title">Delete account</Typography>
        <DeleteAccountButton />

        <Typography variant="title">Notifications</Typography>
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

        <Typography variant="title">Toggles</Typography>
        <div>
            <Toggle checked={toggleOn} onChange={setToggleOn}>Following list</Toggle>
            <Toggle checked={toggleOff} onChange={setToggleOff}>Liked Posts</Toggle>
            <Toggle checked={false} onChange={() => {}} disabled>Disabled</Toggle>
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
    </div>;
}

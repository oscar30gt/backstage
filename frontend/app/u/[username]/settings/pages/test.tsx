import { SubmitEvent, useState } from "react";
import { CheckmarkCircle02Icon, TestTube01Icon, UnavailableIcon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Textfield } from "../../../../../components/forms/textfield";
import { Toggle } from "../../../../../components/forms/toggle";
import { NavigationLink } from "../../../../../components/navigation/navigationLink";
import { Notification } from "../../../../../components/notification/notification";
import { Typography } from "../../../../../components/typography";
import { Authentication, type AuthUser } from "../../../../../lib/supabase/authentication";
import { errorMessage } from "../../../../login/flow";

/** Props of `TestPage`. */
export interface TestPageProps {
    /** The logged in account, for its email. */
    account: AuthUser;
}

/**
 * Temporary page of the settings with what isn't in its own section yet: the email form,
 * every kind of notification, the button variants and the toggles. It also opens itself again, to try
 * nested pages.
 */
export function TestPage({ account }: TestPageProps) {
    // Which notification the test buttons are showing
    const [testNotification, setTestNotification] = useState<string | null>(null);
    // State of the test toggles
    const [toggleOn, setToggleOn] = useState(true);
    const [toggleOff, setToggleOff] = useState(false);

    return <div className="settings-test">
        <NavigationLink to="test" icon={TestTube01Icon}>Nested test</NavigationLink>

        <Typography variant="title">Email</Typography>
        <EmailForm email={account.email} />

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


// -------- Email -----------------------------------------------------------------------


/** Props of `EmailForm`. */
interface EmailFormProps {
    /** Current email of the account, prefilled in the form. */
    email: string | null;
}

/**
 * Changes the email of the logged in account. The new one is only used once confirmed from
 * the link sent to it.
 */
function EmailForm({ email: currentEmail }: EmailFormProps) {
    const [email, setEmail] = useState(currentEmail ?? "");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    // Shown after saving
    const [notice, setNotice] = useState("");

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setError("");
        setNotice("");

        const next = email.trim();
        if (!next || next === currentEmail) return setError("Nothing to change");

        setLoading(true);
        try {
            const { emailPending } = await Authentication.updateCredentials({ email: next });
            setNotice(emailPending ? `Saved. Open the link sent to ${next} to confirm it` : "Saved");
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    return <form onSubmit={submit}>
        <Textfield label="Email" type="email" value={email} onChange={setEmail} />
        <FormError message={error} />
        {notice && <Typography>{notice}</Typography>}
        <Button label={loading ? "Saving..." : "Save"} type="submit" size="medium" disabled={loading} />
    </form>;
}

import {
    ChartLineData01Icon,
    InformationCircleIcon,
    Logout01Icon,
    MicVocalIcon,
    PaintBrush01Icon,
    Shield01Icon,
    TestTube01Icon,
    UniversalAccessCircleIcon,
    UserIcon,
    UserSettings01Icon,
} from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormError } from "@/components/forms";
import { ListItem } from "@/components/list";
import { NavigationLink } from "@/components/navigation";
import { Notification } from "@/components/notification";
import { Authentication } from "@/lib/supabase/authentication";

/**
 * Props for the `SettingsHome` component.
 */
export interface SettingsHomeProps {

    /**
     * Error to show above the list, e.g. from coming back from linking an account.
     */
    error: string;

    /**
     * Whether the user is an admin: only then the Control Panel shows.
     */
    isAdmin: boolean;

    /**
     * Whether the user is an artist: only then the Artist Profile and Metrics show.
     */
    isArtist: boolean;
}

/**
 * First page of the settings: a link to each section, and logging out.
 */
export function SettingsHome({ error, isAdmin, isArtist }: SettingsHomeProps) {

    const router = useRouter();
    const [loggingOut, setLoggingOut] = useState(false);

    /** Logs out, then goes to the home page. */
    async function logOut() {
        await Authentication.logOut();
        router.push("/");
    }

    return (
        <>
            {loggingOut && <Notification
                label="You will log out from this account."
                destructive
                buttons={[
                    { label: "Cancel", variant: "secondary" },
                    { label: "Log Out", onClick: logOut },
                ]}
                onClose={() => setLoggingOut(false)}
                modal
            />}
            <FormError message={error} />
            <nav>
                <NavigationLink to="account" icon={UserIcon} chevron={false}>Account</NavigationLink>
                <NavigationLink to="privacy" icon={Shield01Icon} chevron={false}>Privacy and Security</NavigationLink>
                <NavigationLink to="accessibility" icon={UniversalAccessCircleIcon} chevron={false}>Accessibility</NavigationLink>
                <NavigationLink to="appearance" icon={PaintBrush01Icon} chevron={false}>Appearance</NavigationLink>
                {isAdmin && <NavigationLink to="control-panel" icon={UserSettings01Icon} chevron={false}>Control Panel</NavigationLink>}
                {isArtist && <NavigationLink to="artist-profile" icon={MicVocalIcon} chevron={false}>Artist Profile</NavigationLink>}
                {isArtist && <NavigationLink to="metrics" icon={ChartLineData01Icon} chevron={false}>Metrics</NavigationLink>}
                <NavigationLink to="help" icon={InformationCircleIcon} chevron={false}>Help</NavigationLink>
                <NavigationLink to="test" icon={TestTube01Icon} chevron={false}>Test</NavigationLink>
                <ListItem icon={Logout01Icon} destructive onClick={() => setLoggingOut(true)}>Log Out</ListItem>
            </nav>
        </>
    );
}

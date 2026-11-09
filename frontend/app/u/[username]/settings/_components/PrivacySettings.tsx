import { UnavailableIcon } from "@hugeicons/core-free-icons";

import { Button } from "@/components/buttons";
import { Toggle } from "@/components/forms";
import { NavigationLink } from "@/components/navigation";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";

import { type Settings, useSettings } from "../_hooks/useSettings";

/**
 * Privacy and Security section of the settings: who sees the profile's lists, blocked users and
 * downloading the personal information.
 *
 * The toggles are saved as soon as they change, and go back if saving fails. While the account
 * loads, their switches are skeletons. Blocked users open their own page. The download does
 * nothing yet.
 */
export function PrivacySettings() {

    const store = useSettings();

    // A failed change is undone by `edit` itself
    function save(changes: Partial<Settings>) {
        store?.edit(changes).catch(() => { });
    }

    /** A toggle of a setting, or its skeleton while the settings load. */
    function toggle(setting: keyof Settings, label: string) {
        if (!store) return <div className="settings-toggle-skeleton">
            <Typography variant="label">{label}</Typography>
            <Skeleton />
        </div>;
        return <Toggle checked={store.settings[setting]} onChange={(on) => save({ [setting]: on })}>{label}</Toggle>;
    }

    return (
        <div className="settings-page">
            <section aria-busy={!store || undefined}>
                <Typography variant="subtitle">Profile visibility</Typography>
                {toggle("showFollowing", "Following list")}
                {toggle("showLikedPosts", "Liked Posts")}
            </section>

            <div className="settings-list">
                <NavigationLink to="blocked-users" icon={UnavailableIcon}>Blocked Users</NavigationLink>
            </div>

            <section>
                <Button label="Download my Personal Information" variant="secondary" size="small" />
            </section>
        </div>
    );
}

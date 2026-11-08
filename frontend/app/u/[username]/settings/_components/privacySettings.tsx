import { UnavailableIcon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../../components/buttons/button";
import { Toggle } from "../../../../../components/forms/toggle";
import { NavigationLink } from "../../../../../components/navigation/navigationLink";
import { Typography } from "../../../../../components/typography/typography";
import { Settings, useSettings } from "../_hooks/useSettings";

/**
 * Privacy and Security section of the settings: who sees the profile's lists, blocked users and
 * downloading the personal information.
 *
 * The toggles are saved as soon as they change, and go back if saving fails. Blocked users open
 * their own page. The download does nothing yet.
 */
export function PrivacySettings() {

    const { settings, edit } = useSettings();

    // A failed change is undone by `edit` itself
    function save(changes: Partial<Settings>) {
        edit(changes).catch(() => { });
    }

    return <div className="settings-page">
        <section>
            <Typography variant="subtitle">Profile visibility</Typography>
            <Toggle checked={settings.showFollowing} onChange={(on) => save({ showFollowing: on })}>Following list</Toggle>
            <Toggle checked={settings.showLikedPosts} onChange={(on) => save({ showLikedPosts: on })}>Liked Posts</Toggle>
        </section>

        <div className="settings-list">
            <NavigationLink to="blocked-users" icon={UnavailableIcon}>Blocked Users</NavigationLink>
        </div>

        <section>
            <Button label="Download my Personal Information" variant="secondary" size="small" />
        </section>
    </div>;
}

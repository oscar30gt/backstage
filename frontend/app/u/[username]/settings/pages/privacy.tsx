import { useState } from "react";
import { UnavailableIcon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../../components/buttons/button";
import { FormError } from "../../../../../components/forms/formError";
import { Toggle } from "../../../../../components/forms/toggle";
import { ListItem } from "../../../../../components/list/listItem";
import { Typography } from "../../../../../components/typography";
import { errorMessage } from "../../../../login/flow";
import { Settings, useSettings } from "../settingsContext";

/**
 * Privacy and Security section of the settings: who sees the profile's lists, blocked users and
 * downloading the personal information.
 *
 * The toggles are saved as soon as they change. Blocked users and the download do nothing yet.
 */
export function PrivacyPage() {
    const { settings, edit } = useSettings();
    const [error, setError] = useState("");

    function save(changes: Partial<Settings>) {
        setError("");
        edit(changes).catch((e) => setError(errorMessage(e)));
    }

    return <div className="settings-page">
        <Typography variant="subtitle">Profile visibility</Typography>
        <div className="settings-toggles">
            <Toggle checked={settings.showFollowingList} onChange={(on) => save({ showFollowingList: on })}>Following list</Toggle>
            <Toggle checked={settings.showLikedPosts} onChange={(on) => save({ showLikedPosts: on })}>Liked Posts</Toggle>
        </div>
        <FormError message={error} />

        <div className="settings-list">
            <ListItem icon={UnavailableIcon} chevron>Blocked Users</ListItem>
        </div>

        <Button label="Download my Personal Information" style="secondary" size="small" />
    </div>;
}

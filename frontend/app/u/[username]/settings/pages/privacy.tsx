import { useState } from "react";
import { UnavailableIcon } from "@hugeicons/core-free-icons";
import { Button } from "../../../../../components/buttons/button";
import { Toggle } from "../../../../../components/forms/toggle";
import { ListItem } from "../../../../../components/list/listItem";
import { Typography } from "../../../../../components/typography";

/**
 * Privacy and Security section of the settings: who sees the profile's lists, blocked users and
 * downloading the personal information.
 *
 * Only the layout for now: the toggles aren't saved, and the other rows do nothing yet.
 */
export function PrivacyPage() {
    const [showFollowing, setShowFollowing] = useState(true);
    const [showLikedPosts, setShowLikedPosts] = useState(false);

    return <div className="settings-page">
        <Typography variant="subtitle">Profile visibility</Typography>
        <div className="settings-toggles">
            <Toggle checked={showFollowing} onChange={setShowFollowing}>Following list</Toggle>
            <Toggle checked={showLikedPosts} onChange={setShowLikedPosts}>Liked Posts</Toggle>
        </div>

        <div className="settings-list">
            <ListItem icon={UnavailableIcon} chevron>Blocked Users</ListItem>
        </div>

        <Button label="Download my Personal Information" style="secondary" size="small" />
    </div>;
}

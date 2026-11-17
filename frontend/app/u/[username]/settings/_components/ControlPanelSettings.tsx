import { Flag01Icon, MicVocalIcon, UserMultipleIcon } from "@hugeicons/core-free-icons";

import { NavigationLink } from "@/components/navigation";

/**
 * Control Panel section of the settings, only for admins: a link to each of its pages. The
 * reports made by users (see `ReportsSettings`), the requests to become an artist (see
 * `ArtistRequestsSettings`) and every user, to ban them or give them the admin role (see
 * `UsersSettings`).
 */
export function ControlPanelSettings() {

    return (
        <div className="settings-page">
            <nav>
                <NavigationLink to="reports" icon={Flag01Icon} chevron={false}>Reports</NavigationLink>
                <NavigationLink to="artist-requests" icon={MicVocalIcon} chevron={false}>Artist Requests</NavigationLink>
                <NavigationLink to="users" icon={UserMultipleIcon} chevron={false}>Users</NavigationLink>
            </nav>
        </div>
    );
}

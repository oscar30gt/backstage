import { Flag01Icon } from "@hugeicons/core-free-icons";

import { NavigationLink } from "@/components/navigation";

/**
 * Control Panel section of the settings, only for admins: a link to each of its pages. For now,
 * the reports made by users (see `ReportsSettings`).
 */
export function ControlPanelSettings() {

    return (
        <div className="settings-page">
            <nav>
                <NavigationLink to="reports" icon={Flag01Icon} chevron={false}>Reports</NavigationLink>
            </nav>
        </div>
    );
}

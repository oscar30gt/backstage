import { UnavailableIcon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Button } from "@/components/buttons";
import { FormError, Toggle } from "@/components/forms";
import { NavigationLink } from "@/components/navigation";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { errorMessage } from "@/lib/errors";

import { type Settings, useSettings } from "../_hooks/useSettings";
import { downloadPersonalData } from "../_utils/personalData";

/**
 * Privacy and Security section of the settings: who sees the profile's lists, blocked users and
 * downloading the personal information.
 *
 * The toggles are saved as soon as they change, and go back if saving fails. While the account
 * loads, their switches are skeletons. Blocked users open their own page. The download gathers
 * the personal information and saves it as a page styled like the app (see `downloadPersonalData`).
 */
export function PrivacySettings() {

    const store = useSettings();
    const [downloading, setDownloading] = useState(false);
    const [downloadError, setDownloadError] = useState("");

    async function download() {
        setDownloading(true);
        setDownloadError("");
        try {
            await downloadPersonalData();
        } catch (e) {
            setDownloadError(errorMessage(e));
        } finally {
            setDownloading(false);
        }
    }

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
                <Button
                    label={downloading ? "Preparing..." : "Download my Personal Information"}
                    variant="secondary"
                    size="small"
                    disabled={downloading}
                    onClick={download}
                />
                <FormError message={downloadError} />
            </section>
        </div>
    );
}

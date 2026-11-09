"use client";

import { AlertCircleIcon, CheckmarkCircle02Icon, SentIcon, UserWarning01Icon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { HeaderMenu } from "@/components/layout";
import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { API, ApiError } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { shareLink } from "@/lib/share";

/** Reasons offered when reporting a user, sent as the report's reason. */
const REPORT_REASONS = [
    "Offensive Content",
    "Spam or Scam",
    "Fake Account or Impersonation",
    "Harassment or Bullying",
    "Other",
];

/** Clear message for the errors a report can run into, the rest keep the backend's message. */
function reportError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to report users";
        if (e.status === 404) return "This user no longer exists";
        if (e.status === 409) return "You already reported this user";
    }
    return errorMessage(e);
}

/**
 * Props for the `ProfileMenu` component.
 */
export interface ProfileMenuProps {

    /**
     * Profile the menu is about.
     */
    profile: UserRes;

    /**
     * Whether there's a session. Without one, reporting goes to the login.
     */
    loggedIn: boolean;
}

/**
 * "..." menu of someone else's profile, for the header: share the profile or report the user,
 * with the report's reasons and result shown as notifications.
 *
 * @example
 * <Header><ProfileMenu profile={profile} loggedIn={me !== null} /></Header>
 */
export function ProfileMenu({ profile, loggedIn }: ProfileMenuProps) {

    const router = useRouter();
    // Whether the report reasons are shown, and how the report went once sent
    const [reporting, setReporting] = useState(false);
    const [reportResult, setReportResult] = useState<{ label: string; failed: boolean } | null>(null);

    /** Shares the link to this profile. */
    async function share() {
        try {
            await shareLink(`${window.location.origin}/u/${profile.username}`, profile.name);
        } catch (e) {
            console.error("Couldn't share the profile:", e);
        }
    }

    /** Shows the report reasons. Reporting needs a session, so without one it goes to the login. */
    function openReport() {
        if (loggedIn) setReporting(true);
        else router.push("/login");
    }

    /** Sends the report with the picked reason, then says how it went. */
    async function report(reason: string) {
        try {
            await API.reportUser(profile.username, { reason });
            setReportResult({ label: `@${profile.username} has been reported`, failed: false });
        } catch (e) {
            setReportResult({ label: reportError(e), failed: true });
        }
    }

    return (
        <>
            <HeaderMenu label="More options">
                <Menu.Item icon={SentIcon} onSelect={share}>Share Profile</Menu.Item>
                <Menu.Item icon={UserWarning01Icon} onSelect={openReport}>Report User</Menu.Item>
            </HeaderMenu>

            {reporting && <Notification
                label={`Why are you reporting @${profile.username}?`}
                modal
                buttons={[
                    ...REPORT_REASONS.map((reason) => ({ label: reason, onClick: () => report(reason) })),
                    { label: "Cancel", variant: "secondary" as const },
                ]}
                onClose={() => setReporting(false)}
            />}

            {reportResult && <Notification
                label={reportResult.label}
                icon={reportResult.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
                destructive={reportResult.failed}
                onClose={() => setReportResult(null)}
            />}
        </>
    );
}

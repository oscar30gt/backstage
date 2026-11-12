"use client";

import { SentIcon, UserWarning01Icon } from "@hugeicons/core-free-icons";

import { HeaderMenu } from "@/components/layout";
import { Menu } from "@/components/menu";
import { USER_REPORT_REASONS, useReport } from "@/hooks/useReport";
import { API } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";
import { shareLink } from "@/lib/share";

/**
 * Props for the `ProfileMenu` component.
 */
export interface ProfileMenuProps {

    /**
     * Profile the menu is about.
     */
    profile: UserRes;
}

/**
 * "..." menu of someone else's profile, for the header: share the profile or report the user
 * (see `useReport`). Without a session, reporting goes to the login.
 *
 * @example
 * <Header><ProfileMenu profile={profile} /></Header>
 */
export function ProfileMenu({ profile }: ProfileMenuProps) {

    const report = useReport({
        noun: "user",
        send: (reason) => API.reportUser(profile.username, { reason }),
        reasons: USER_REPORT_REASONS,
        question: `Why are you reporting @${profile.username}?`,
        success: `@${profile.username} has been reported`,
    });

    /** Shares the link to this profile. */
    async function share() {
        try {
            await shareLink(`${window.location.origin}/u/${profile.username}`, profile.name);
        } catch (e) {
            console.error("Couldn't share the profile:", e);
        }
    }

    return (
        <>
            <HeaderMenu label="More options">
                <Menu.Item icon={SentIcon} onSelect={share}>Share Profile</Menu.Item>
                <Menu.Item icon={UserWarning01Icon} onSelect={report.open}>Report User</Menu.Item>
            </HeaderMenu>

            {report.dialog}
        </>
    );
}

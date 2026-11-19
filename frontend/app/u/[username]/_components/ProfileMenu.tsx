"use client";

import { SendIcon, UnavailableIcon, UserWarning01Icon } from "@hugeicons/core-free-icons";
import { useEffect, useState } from "react";

import { HeaderMenu } from "@/components/layout";
import { Menu } from "@/components/menu";
import { useBlock } from "@/hooks/useBlock";
import { useLoggedUsername } from "@/contexts/session-context";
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
 * "..." menu of someone else's profile, for the header: share the profile, block or unblock the user
 * (see `useBlock`) or report it (see `useReport`). Without a session, blocking or reporting goes to the login.
 *
 * @example
 * <Header><ProfileMenu profile={profile} /></Header>
 */
export function ProfileMenu({ profile }: ProfileMenuProps) {

    const me = useLoggedUsername();
    // Whether the logged user blocks this one, `false` without a session or until it's known
    const [blocked, setBlocked] = useState(false);
    const blocking = useBlock(profile.username, { onBlocked: () => setBlocked(true), onUnblocked: () => setBlocked(false) });

    const report = useReport({
        noun: "user",
        send: (reason) => API.reportUser(profile.username, { reason }),
        reasons: USER_REPORT_REASONS,
        question: `Why are you reporting @${profile.username}?`,
        success: `@${profile.username} has been reported`,
    });

    // Whether it's blocked, once there's a session
    useEffect(() => {
        if (!me) return;
        let current = true;
        API.checkBlock(profile.username)
            .then((res) => { if (current) setBlocked(res.blocked); })
            .catch(() => { /* Offers to block: blocking again is harmless */ });
        return () => { current = false; };
    }, [me, profile.username]);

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
                <Menu.Item icon={SendIcon} onSelect={share}>Share Profile</Menu.Item>
                {blocked
                    ? <Menu.Item icon={UnavailableIcon} onSelect={blocking.unblock}>Unblock User</Menu.Item>
                    : <Menu.Item icon={UnavailableIcon} onSelect={blocking.block}>Block User</Menu.Item>}
                <Menu.Item icon={UserWarning01Icon} onSelect={report.open}>Report User</Menu.Item>
            </HeaderMenu>

            {blocking.dialog}
            {report.dialog}
        </>
    );
}

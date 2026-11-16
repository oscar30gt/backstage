"use client";

import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    SentIcon,
    UserBlock01Icon,
    UserWarning01Icon,
} from "@hugeicons/core-free-icons";
import { useEffect, useState } from "react";

import { HeaderMenu } from "@/components/layout";
import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { useLoggedUser } from "@/hooks/useLoggedUser";
import { USER_REPORT_REASONS, useReport } from "@/hooks/useReport";
import { API } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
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
 * "..." menu of someone else's profile, for the header: share the profile, block/unblock or report the user
 * (see `useReport`). Without a session, blocking or reporting goes to the login.
 *
 * @example
 * <Header><ProfileMenu profile={profile} /></Header>
 */
export function ProfileMenu({ profile }: ProfileMenuProps) {
    const me = useLoggedUser();
    const [blocked, setBlocked] = useState(false);
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    const report = useReport({
        noun: "user",
        send: (reason) => API.reportUser(profile.username, { reason }),
        reasons: USER_REPORT_REASONS,
        question: `Why are you reporting @${profile.username}?`,
        success: `@${profile.username} has been reported`,
    });

    useEffect(() => {
        if (!me || me.username === profile.username) {
            setBlocked(false);
            return;
        }
        let current = true;
        API.checkBlock(profile.username)
            .then(({ blocked: isBlocked }) => {
                if (current) setBlocked(isBlocked);
            })
            .catch(() => {
                if (current) setBlocked(false);
            });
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

    /** Blocks or unblocks this user. */
    async function toggleBlock() {
        if (!me) {
            window.location.href = "/login";
            return;
        }
        try {
            if (blocked) {
                await API.unblockUser(profile.username);
                setBlocked(false);
                setResult({ label: `@${profile.username} has been unblocked`, failed: false });
            } else {
                await API.blockUser(profile.username);
                setBlocked(true);
                setResult({ label: `@${profile.username} has been blocked`, failed: false });
            }
        } catch (e) {
            setResult({ label: errorMessage(e), failed: true });
        }
    }

    return (
        <>
            <HeaderMenu label="More options">
                <Menu.Item icon={SentIcon} onSelect={share}>Share Profile</Menu.Item>
                <Menu.Item icon={UserBlock01Icon} onSelect={toggleBlock}>
                    {blocked ? "Unblock User" : "Block User"}
                </Menu.Item>
                <Menu.Item icon={UserWarning01Icon} onSelect={report.open}>Report User</Menu.Item>
            </HeaderMenu>

            {report.dialog}

            {result && (
                <Notification
                    label={result.label}
                    icon={result.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
                    destructive={result.failed}
                    onClose={() => setResult(null)}
                />
            )}
        </>
    );
}
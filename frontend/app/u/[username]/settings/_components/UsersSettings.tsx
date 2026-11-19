"use client";

import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    CrownIcon,
    EllipsisIcon,
    UserBlock01Icon,
    UserRemove01Icon,
    UserUnlock01Icon,
    ViewIcon,
} from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Select, Textfield } from "@/components/forms";
import { Icon } from "@/components/icon";
import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { Typography } from "@/components/typography";
import { useLoggedUsername } from "@/contexts/session-context";
import { useNearEnd } from "@/hooks/useNearEnd";
import { API, ApiError } from "@/lib/api/endpoints";
import { type ModeratedUserRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { Format } from "@/lib/format";

import { useModeratedUsers } from "../_hooks/useModeratedUsers";
import { AdminUserRow, AdminUserRowSkeleton } from "./admin-user-row/AdminUserRow";

/** Users that stand in for the list while it loads. */
const SKELETONS = 6;

/** Which users to list, by their ban. */
const BAN_OPTIONS = [
    { value: "all", label: "All users" },
    { value: "banned", label: "Banned" },
    { value: "active", label: "Not banned" },
];

/** The `banned` filter of a `BAN_OPTIONS` value. */
const toBanned = (value: string) => value === "all" ? null : value === "banned";

/** Badges of a user's moderation flags. */
const badgesOf = (user: ModeratedUserRes) => [...user.isAdmin ? ["Admin"] : [], ...user.isBanned ? ["Banned"] : []];

/**
 * A change of a user's flags, and what it's called.
 */
interface Action {

    /**
     * Calls the backend.
     */
    run: () => Promise<void>;

    /**
     * Flags of the user once done.
     */
    flags: Pick<ModeratedUserRes, "isAdmin" | "isBanned">;

    /**
     * Message once done, e.g. `"@hugo has been banned"`.
     */
    done: string;

    /**
     * Question asking to confirm it, for the ones that take something away. Left out to do it at once.
     */
    confirm?: { label: string; button: string };
}

/** The actions on a user, by name. */
function actionsOf(user: ModeratedUserRes) {
    const name = `@${user.username}`;
    return {
        ban: {
            run: () => API.banUser(user.username), flags: { ...user, isBanned: true }, done: `${name} has been banned`,
            confirm: { label: `Ban ${name}? They will act as logged out until the ban is removed.`, button: "Ban" },
        },
        unban: { run: () => API.unbanUser(user.username), flags: { ...user, isBanned: false }, done: `${name} is no longer banned` },
        makeAdmin: { run: () => API.makeAdmin(user.username), flags: { ...user, isAdmin: true }, done: `${name} is now an admin` },
        removeAdmin: {
            run: () => API.removeAdmin(user.username), flags: { ...user, isAdmin: false }, done: `${name} is no longer an admin`,
            confirm: { label: `Remove the admin role of ${name}? They won't see the Control Panel anymore.`, button: "Remove" },
        },
    } satisfies Record<string, Action>;
}

/**
 * Users page of the Control Panel, only for admins: every user sorted by username, searched by
 * username or name and filtered by their ban, loaded as it scrolls. Each shows whether they're an
 * admin or banned, and from their "..." menu the admin opens their profile, bans or unbans them,
 * or gives or takes away the admin role. Banning and taking the role away are confirmed first.
 * The admin's own row has no menu, so they can't ban themselves or drop their own role.
 */
export function UsersSettings() {

    const router = useRouter();
    const me = useLoggedUsername();
    const [text, setText] = useState("");
    const [ban, setBan] = useState("all");
    const { users, total, error, nextCursor, loadMore, setFlags } = useModeratedUsers(text, toBanned(ban));
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, users.length]);
    const [confirming, setConfirming] = useState<{ user: ModeratedUserRes; action: Action } | null>(null);
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    /** Changes a user's flags, then says how it went. Already done (409) counts as done. */
    async function perform(user: ModeratedUserRes, action: Action) {
        try {
            await action.run().catch((e) => {
                if (!(e instanceof ApiError && e.status === 409)) throw e;
            });
            setFlags(user.username, { isAdmin: action.flags.isAdmin, isBanned: action.flags.isBanned });
            setResult({ label: action.done, failed: false });
        } catch (e) {
            const label = e instanceof ApiError && e.status === 404 ? "This user no longer exists" : errorMessage(e);
            setResult({ label, failed: true });
        }
    }

    /** Does an action, asking first if it needs to be confirmed. */
    function start(user: ModeratedUserRes, action: Action) {
        if (action.confirm) setConfirming({ user, action });
        else perform(user, action);
    }

    /** The "..." menu of a user. */
    function menu(user: ModeratedUserRes) {
        const actions = actionsOf(user);
        return (
            <Menu.Root>
                <Menu.Trigger>
                    <button type="button" className="admin-user-menu" aria-label={`Options for @${user.username}`} title={`Options for @${user.username}`}>
                        <Icon icon={EllipsisIcon} />
                    </button>
                </Menu.Trigger>
                <Menu.Content align="end">
                    <Menu.Item icon={ViewIcon} onSelect={() => router.push(`/u/${user.username}`)}>View Profile</Menu.Item>
                    {user.isBanned
                        ? <Menu.Item icon={UserUnlock01Icon} onSelect={() => start(user, actions.unban)}>Remove Ban</Menu.Item>
                        : <Menu.Item icon={UserBlock01Icon} onSelect={() => start(user, actions.ban)}>Ban User</Menu.Item>}
                    {user.isAdmin
                        ? <Menu.Item icon={UserRemove01Icon} onSelect={() => start(user, actions.removeAdmin)}>Remove Admin</Menu.Item>
                        : <Menu.Item icon={CrownIcon} onSelect={() => start(user, actions.makeAdmin)}>Make Admin</Menu.Item>}
                </Menu.Content>
            </Menu.Root>
        );
    }

    /** The list, or what's shown instead. */
    function content() {
        if (total === undefined && !error) return <div aria-busy="true" aria-label="Loading users">
            {Array.from({ length: SKELETONS }, (_, i) => <AdminUserRowSkeleton key={i} />)}
        </div>;
        if (error && users.length === 0) return <Typography variant="caption" align="center" className="admin-users-status">Couldn't load the users.</Typography>;
        if (users.length === 0) return <Typography variant="caption" align="center" className="admin-users-status">No users found.</Typography>;

        return (
            <div>
                {users.map((user) => (
                    <AdminUserRow key={user.username} user={user} badges={badgesOf(user)}>
                        {user.username !== me && menu(user)}
                    </AdminUserRow>
                ))}
                {nextCursor && !error && <>
                    <div ref={end} aria-hidden="true" />
                    <AdminUserRowSkeleton />
                </>}
                {error && <Typography variant="caption" align="center" className="admin-users-status">Couldn't load more users.</Typography>}
            </div>
        );
    }

    return (
        <div className="settings-page">
            <section>
                <Textfield placeholder="Search by username or name" value={text} onChange={setText} />
                <Select label="Show" options={BAN_OPTIONS} value={ban} onChange={setBan} />
                {total !== undefined && <Typography variant="caption">{total === 1 ? "1 user" : `${Format.count(total)} users`}</Typography>}
            </section>

            {content()}

            {confirming && confirming.action.confirm && <Notification
                label={confirming.action.confirm.label}
                destructive
                modal
                buttons={[
                    { label: "Cancel", variant: "secondary" },
                    { label: confirming.action.confirm.button, onClick: () => perform(confirming.user, confirming.action) },
                ]}
                onClose={() => setConfirming(null)}
            />}

            {result && <Notification
                label={result.label}
                icon={result.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
                destructive={result.failed}
                onClose={() => setResult(null)}
            />}
        </div>
    );
}

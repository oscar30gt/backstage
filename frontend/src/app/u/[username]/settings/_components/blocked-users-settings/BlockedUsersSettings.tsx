"use client";

import "./blockedUsersSettings.css";

import { EllipsisIcon, UnavailableIcon, ViewIcon } from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Menu } from "@/components/menu";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useBlock } from "@/hooks/useBlock";
import { useNearEnd } from "@/hooks/useNearEnd";
import { type UserRes } from "@/lib/api/types";
import { Format } from "@/lib/format";

import { useBlockedUsers } from "../../_hooks/useBlockedUsers";

/** Blocked users that stand in for the list while it loads. */
const SKELETONS = 6;

/**
 * Placeholder of a blocked user while the list loads: their avatar, name and username.
 */
function BlockedUserSkeleton() {
    return (
        <div className="blocked-user">
            <Skeleton radius="full" className="backstage-avatar" />
            <div className="blocked-user-names">
                <Skeleton text="label" width="8rem" />
                <Skeleton text="caption" width="5rem" />
            </div>
        </div>
    );
}

/**
 * Props for the `BlockedUser` component.
 */
interface BlockedUserProps {

    /**
     * The user blocked.
     */
    user: UserRes;

    /**
     * Called once it's unblocked, to stop listing it.
     */
    onUnblocked: () => void;
}

/**
 * A blocked user: a link to their profile, and a menu to view it or unblock them (see `useBlock`).
 */
function BlockedUser({ user, onUnblocked }: BlockedUserProps) {

    const router = useRouter();
    const blocking = useBlock(user.username, { onUnblocked });

    return (
        <div className="blocked-user">
            <Link href={`/u/${user.username}`} className="blocked-user-link" aria-label={`View ${user.name}'s profile`}>
                <Avatar user={user} />
                <div className="blocked-user-names">
                    <Typography variant="label">{user.name}</Typography>
                    <Typography variant="caption">{`@${user.username}`}</Typography>
                </div>
            </Link>

            <Menu.Root>
                <Menu.Trigger>
                    <button type="button" className="blocked-user-menu" aria-label={`Options for @${user.username}`} title={`Options for @${user.username}`}>
                        <Icon icon={EllipsisIcon} />
                    </button>
                </Menu.Trigger>
                <Menu.Content align="end">
                    <Menu.Item icon={ViewIcon} onSelect={() => router.push(`/u/${user.username}`)}>View Profile</Menu.Item>
                    <Menu.Item icon={UnavailableIcon} onSelect={blocking.unblock}>Unblock User</Menu.Item>
                </Menu.Content>
            </Menu.Root>

            {blocking.dialog}
        </div>
    );
}

/**
 * Blocked Users page of the settings, opened from Privacy and Security: the users the logged user
 * blocks, sorted by username and loaded as it scrolls, each with a menu to view or unblock them.
 */
export function BlockedUsersSettings() {

    const { users, total, nextCursor, error, loadMore, hideUser } = useBlockedUsers();
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, users.length]);

    /** The list, or what's shown instead. */
    function content() {
        if (total === undefined && !error) return <div className="blocked-users-list" aria-busy="true" aria-label="Loading blocked users">
            {Array.from({ length: SKELETONS }, (_, i) => <BlockedUserSkeleton key={i} />)}
        </div>;
        if (error && users.length === 0) return <Typography variant="caption" align="center" className="blocked-users-status">Couldn't load the blocked users.</Typography>;
        if (users.length === 0) return <Typography variant="caption" align="center" className="blocked-users-status">You haven't blocked anyone.</Typography>;

        return (
            <div className="blocked-users-list">
                {users.map((user) => <BlockedUser key={user.username} user={user} onUnblocked={() => hideUser(user.username)} />)}
                {nextCursor && !error && <>
                    <div ref={end} aria-hidden="true" />
                    <BlockedUserSkeleton />
                </>}
                {error && <Typography variant="caption" align="center" className="blocked-users-status">Couldn't load more blocked users.</Typography>}
            </div>
        );
    }

    return (
        <div className="settings-page blocked-users-settings">
            <section>
                <Typography variant="caption">
                    {"Blocked users see you as \"User not found\" and none of your posts, and their posts leave your feed and search."}
                </Typography>
                {total !== undefined && <Typography variant="caption">{total === 1 ? "1 blocked user" : `${Format.count(total)} blocked users`}</Typography>}
            </section>

            {content()}
        </div>
    );
}

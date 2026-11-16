"use client";

import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    EllipsisIcon,
    UserBlock01Icon,
    ViewIcon,
} from "@hugeicons/core-free-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useNearEnd } from "@/hooks/useNearEnd";
import { API } from "@/lib/api/endpoints";
import { type UserRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { Format } from "@/lib/format";

/** Blocked users that stand in for the list while it loads. */
const SKELETONS = 6;

/**
 * Placeholder of a blocked user while the list loads: their avatar, name and username.
 */
function BlockedUserSkeleton() {
    return (
        <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "8px 0" }}>
            <Skeleton radius="full" className="backstage-avatar" />
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <Skeleton text="label" width="8rem" />
                <Skeleton text="caption" width="5rem" />
            </div>
        </div>
    );
}

/**
 * Blocked Users page of the settings, opened from Privacy and Security.
 */
export function BlockedUsersSettings() {
    const router = useRouter();
    const [users, setUsers] = useState<UserRes[]>([]);
    const [total, setTotal] = useState<number>();
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    useEffect(() => {
        let current = true;
        setLoading(true);
        setError(false);

        API.listMyBlocked({ limit: 20 })
            .then(({ blocked, total: count, nextCursor: cursor }) => {
                if (!current) return;
                setUsers(blocked);
                setTotal(count);
                setNextCursor(cursor);
            })
            .catch(() => {
                if (current) setError(true);
            })
            .finally(() => {
                if (current) setLoading(false);
            });

        return () => { current = false; };
    }, []);

    const loadMore = useCallback(async () => {
        if (!nextCursor) return;
        try {
            const { blocked, nextCursor: cursor } = await API.listMyBlocked({
                limit: 20,
                after: nextCursor,
            });
            setUsers(prev => [...prev, ...blocked]);
            setNextCursor(cursor);
        } catch {
            setError(true);
        }
    }, [nextCursor]);

    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, users.length]);

    async function unblock(user: UserRes) {
        try {
            await API.unblockUser(user.username);
            setUsers(prev => prev.filter(u => u.username !== user.username));
            setTotal(prev => (prev !== undefined ? Math.max(0, prev - 1) : undefined));
            setResult({ label: `@${user.username} has been unblocked`, failed: false });
        } catch (e) {
            setResult({ label: errorMessage(e), failed: true });
        }
    }

    function content() {
        if (loading) {
            return (
                <div aria-busy="true" aria-label="Loading blocked users" style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {Array.from({ length: SKELETONS }, (_, i) => <BlockedUserSkeleton key={i} />)}
                </div>
            );
        }
        if (error && users.length === 0) {
            return <Typography variant="caption" align="center">{"Couldn't load blocked users."}</Typography>;
        }
        if (users.length === 0) {
            return <Typography variant="caption" align="center">No blocked users.</Typography>;
        }

        return (
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                {users.map((user) => (
                    <div
                        key={user.username}
                        style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "12px",
                            padding: "8px 0",
                        }}
                    >
                        <Link
                            href={`/u/${user.username}`}
                            aria-label={`View ${user.name}'s profile`}
                            style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "12px",
                                textDecoration: "none",
                                color: "inherit",
                                minWidth: 0,
                            }}
                        >
                            <Avatar user={user} />
                            <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                                <Typography variant="label">{user.name}</Typography>
                                <Typography variant="caption">{`@${user.username}`}</Typography>
                            </div>
                        </Link>

                        <Menu.Root>
                            <Menu.Trigger>
                                <button
                                    type="button"
                                    className="report-item-menu"
                                    aria-label={`Options for @${user.username}`}
                                    title={`Options for @${user.username}`}
                                    style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", padding: "4px" }}
                                >
                                    <Icon icon={EllipsisIcon} />
                                </button>
                            </Menu.Trigger>
                            <Menu.Content align="end">
                                <Menu.Item icon={ViewIcon} onSelect={() => router.push(`/u/${user.username}`)}>
                                    View Profile
                                </Menu.Item>
                                <Menu.Item icon={UserBlock01Icon} onSelect={() => unblock(user)}>
                                    Unblock User
                                </Menu.Item>
                            </Menu.Content>
                        </Menu.Root>
                    </div>
                ))}

                {nextCursor && !error && (
                    <>
                        <div ref={end} aria-hidden="true" />
                        <BlockedUserSkeleton />
                    </>
                )}
                {error && <Typography variant="caption" align="center">{"Couldn't load more blocked users."}</Typography>}
            </div>
        );
    }

    return (
        <div className="settings-page">
            {total !== undefined && (
                <Typography variant="caption">
                    {total === 1 ? "1 blocked user" : `${Format.count(total)} blocked users`}
                </Typography>
            )}

            {content()}

            {result && (
                <Notification
                    label={result.label}
                    icon={result.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
                    destructive={result.failed}
                    onClose={() => setResult(null)}
                />
            )}
        </div>
    );
}
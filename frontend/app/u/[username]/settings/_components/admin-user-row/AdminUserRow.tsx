import "./adminUserRow.css";

import Link from "next/link";
import { type ReactNode } from "react";

import { Avatar } from "@/components/avatar";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { type UserRes } from "@/lib/api/types";

/**
 * Props for the `AdminUserRow` component.
 */
export interface AdminUserRowProps {

    /**
     * The user listed.
     */
    user: UserRes;

    /**
     * Line under the username, e.g. `"Requested 2 days ago"`. Left out for none.
     */
    caption?: string;

    /**
     * Badges after the name, e.g. `"Admin"` or `"Banned"`.
     */
    badges?: string[];

    /**
     * What the admin can do with the user: buttons or a menu, at the end of the row.
     */
    children?: ReactNode;
}

/**
 * A user in a list of the Control Panel: a link to their profile (avatar, name, username, and
 * optionally badges and a caption), and the actions on them at the end.
 *
 * @example
 * <AdminUserRow user={user} badges={user.isAdmin ? ["Admin"] : []}>
 *     <Button label="Accept" size="small" onClick={accept} />
 * </AdminUserRow>
 */
export function AdminUserRow({ user, caption, badges = [], children }: AdminUserRowProps) {

    return (
        <div className="admin-user-row">
            <Link href={`/u/${user.username}`} className="admin-user-link" aria-label={`View ${user.name}'s profile`}>
                <Avatar user={user} />
                <div className="admin-user-names">
                    <div className="admin-user-name">
                        <Typography variant="label">{user.name}</Typography>
                        {badges.map((badge) => <Typography key={badge} variant="caption" as="span" bold className="admin-user-badge">{badge}</Typography>)}
                    </div>
                    <Typography variant="caption">{`@${user.username}`}</Typography>
                    {caption && <Typography variant="caption">{caption}</Typography>}
                </div>
            </Link>
            {children && <div className="admin-user-actions">{children}</div>}
        </div>
    );
}

/**
 * Placeholder of an `AdminUserRow` while its list loads: the avatar, name and username.
 */
export function AdminUserRowSkeleton() {

    return (
        <div className="admin-user-row">
            <div className="admin-user-link">
                <Skeleton radius="full" className="backstage-avatar" />
                <div className="admin-user-names">
                    <Skeleton text="label" width="8rem" />
                    <Skeleton text="caption" width="5rem" />
                </div>
            </div>
        </div>
    );
}

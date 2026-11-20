"use client";

import { AlertCircleIcon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { useState } from "react";

import { Button } from "@/components/buttons";
import { Notification } from "@/components/notification";
import { Typography } from "@/components/typography";
import { useNearEnd } from "@/hooks/useNearEnd";
import { API, ApiError } from "@/lib/api/endpoints";
import { type ModeratedUserRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { Format } from "@/lib/format";

import { useArtistRequests } from "../_hooks/useArtistRequests";
import { AdminUserRow, AdminUserRowSkeleton } from "./admin-user-row/AdminUserRow";

/** Requests that stand in for the list while it loads. */
const SKELETONS = 4;

/** Clear message for the errors a decision can run into, the rest keep the backend's message. */
function decisionError(e: unknown) {
    if (e instanceof ApiError && e.status === 404) return "This user no longer exists";
    return errorMessage(e);
}

/**
 * Artist Requests page of the Control Panel, only for admins: the users waiting to become artists,
 * sorted by username and loaded as it scrolls. Accepting one creates their (empty) artist profile;
 * rejecting it keeps the request, so the user sees it was rejected. Either way it leaves the list.
 */
export function ArtistRequestsSettings() {

    const { users, total, error, nextCursor, loadMore, hideUser } = useArtistRequests();
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, users.length]);
    const [busy, setBusy] = useState<string | null>(null);
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    /** Accepts or rejects a request, then stops listing it. Already handled counts as done. */
    async function decide(user: ModeratedUserRes, accept: boolean) {
        setBusy(user.username);
        try {
            await (accept ? API.acceptArtistRequest(user.username) : API.rejectArtistRequest(user.username)).catch((e) => {
                if (!(e instanceof ApiError && e.status === 409)) throw e;
            });
            hideUser(user.username);
            setResult({ label: accept ? `@${user.username} is now an artist` : `The request of @${user.username} has been rejected`, failed: false });
        } catch (e) {
            setResult({ label: decisionError(e), failed: true });
        } finally {
            setBusy(null);
        }
    }

    /** The list, or what's shown instead. */
    function content() {
        if (total === undefined && !error) return <div aria-busy="true" aria-label="Loading artist requests">
            {Array.from({ length: SKELETONS }, (_, i) => <AdminUserRowSkeleton key={i} />)}
        </div>;
        if (error && users.length === 0) return <Typography variant="caption" align="center" className="admin-users-status">Couldn't load the artist requests.</Typography>;
        if (users.length === 0) return <Typography variant="caption" align="center" className="admin-users-status">No artist requests to review.</Typography>;

        return (
            <div>
                {users.map((user) => (
                    <AdminUserRow key={user.username} user={user} caption={user.requestedAt && `Requested ${Format.timeAgo(user.requestedAt)}`}>
                        <Button label="Reject" variant="secondary" size="small" disabled={busy !== null} onClick={() => decide(user, false)} />
                        <Button label="Accept" size="small" disabled={busy !== null} onClick={() => decide(user, true)} />
                    </AdminUserRow>
                ))}
                {nextCursor && !error && <>
                    <div ref={end} aria-hidden="true" />
                    <AdminUserRowSkeleton />
                </>}
                {error && <Typography variant="caption" align="center" className="admin-users-status">Couldn't load more artist requests.</Typography>}
            </div>
        );
    }

    return (
        <div className="settings-page">
            <section>
                <Typography variant="caption">Accepting a request gives the user an empty artist profile, which they fill in from their settings.</Typography>
                {total !== undefined && <Typography variant="caption">{total === 1 ? "1 pending request" : `${Format.count(total)} pending requests`}</Typography>}
            </section>

            {content()}

            {result && <Notification
                label={result.label}
                icon={result.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
                destructive={result.failed}
                onClose={() => setResult(null)}
            />}
        </div>
    );
}

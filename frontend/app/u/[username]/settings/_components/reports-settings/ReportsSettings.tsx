"use client";

import "./reportsSettings.css";

import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    EllipsisIcon,
    UserBlock01Icon,
    ViewIcon,
} from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Select } from "@/components/forms";
import { Icon } from "@/components/icon";
import { Menu } from "@/components/menu";
import { Notification } from "@/components/notification";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useNearEnd } from "@/hooks/useNearEnd";
import { API, ApiError } from "@/lib/api/endpoints";
import { type ReportRes, type TargetType } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { Format } from "@/lib/format";

import { type ReportTargetRef, targetOf, useReports } from "../../_hooks/useReports";

/** Reports that stand in for the list while it loads. */
const SKELETONS = 4;

/** Kinds of target to list: every one, or only one of them. */
const TYPE_OPTIONS = [
    { value: "all", label: "All reports" },
    { value: "user", label: "Users" },
    { value: "post", label: "Posts" },
    { value: "comment", label: "Comments" },
    { value: "date", label: "Concerts" },
];

/** What the View item of each kind of target opens. */
const VIEW_LABELS: Record<TargetType, string> = {
    user: "View Profile",
    post: "View Post",
    comment: "View Comment's Post",
    date: "View Concert",
};

/** How a target is named in its report, e.g. `"@oscar"` or `"Post #8"`. */
function targetLabel({ type, id }: ReportTargetRef) {
    if (type === "user") return `@${id}`;
    if (type === "post") return `Post #${id}`;
    if (type === "comment") return `Comment #${id}`;
    return `Concert #${id}`;
}

/** Page of the concert of a post: its first date's. */
async function postPage(postId: number) {
    const { post } = await API.getPost(postId);
    if (post.dates.length === 0) throw new Error("This post has no dates");
    return `/concert/${post.dates[0]}?postId=${post.id}`;
}

/**
 * Page where a target is seen: a user's profile, a concert, or for a post (and a comment, its
 * post's) the concert of its first date. Those last two are looked up first.
 */
async function targetPage({ type, id }: ReportTargetRef) {
    if (type === "user") return `/u/${id}`;
    if (type === "date") return `/concert/${id}`;
    if (type === "post") return postPage(Number(id));
    const { comment } = await API.getComment(Number(id));
    return postPage(comment.post);
}

/** Clear message for the errors an action can run into, the rest keep the backend's message. */
function actionError(e: unknown, target: ReportTargetRef) {
    if (e instanceof ApiError && e.status === 404) {
        return target.type === "user" ? "This user no longer exists" : "This report or what it's about no longer exists";
    }
    return errorMessage(e);
}

/**
 * An action on a report that needs to be confirmed first.
 */
interface Confirmation {

    /**
     * Message asking for it.
     */
    label: string;

    /**
     * Text of the button that does it.
     */
    button: string;

    /**
     * Does it.
     */
    run: () => void;
}

/**
 * Placeholder of a report while the list loads, laid out like it.
 */
function ReportSkeleton() {

    return (
        <div className="report-item">
            <div className="report-item-header">
                <Skeleton text="label" width="6rem" />
            </div>
            <Skeleton text="body" width="80%" />
            <Skeleton text="caption" width="10rem" />
        </div>
    );
}

/**
 * Reports page of the Control Panel, only for admins: the reports made by users, newest first,
 * optionally only those of a kind of target. From each one's "..." menu, the admin sees what it's
 * about, dismisses it (deleting it), or acts on its target: deleting the post or comment (and its
 * reports with it), or banning the user. More load as it's scrolled to the end.
 */
export function ReportsSettings() {

    const router = useRouter();
    const [type, setType] = useState<TargetType | null>(null);
    const { reports, total, error, nextCursor, loadMore, hideReport, hideTarget } = useReports(type);
    const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, reports.length]);
    const [confirming, setConfirming] = useState<Confirmation | null>(null);
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    /** Opens the page of what a report is about. */
    async function view(target: ReportTargetRef) {
        try {
            router.push(await targetPage(target));
        } catch (e) {
            setResult({ label: actionError(e, target), failed: true });
        }
    }

    /** Runs an action, then says how it went. */
    async function run(action: () => Promise<void>, done: string, target: ReportTargetRef) {
        try {
            await action();
            setResult({ label: done, failed: false });
        } catch (e) {
            setResult({ label: actionError(e, target), failed: true });
        }
    }

    /** Deletes a report, once resolved. */
    function dismiss(report: ReportRes) {
        run(async () => {
            await API.deleteReport(report.id);
            hideReport(report.id);
        }, "The report has been dismissed", targetOf(report.target));
    }

    /** Asks to ban a user, then bans them and dismisses the report. */
    function confirmBan(report: ReportRes, target: ReportTargetRef) {
        const label = targetLabel(target);
        setConfirming({
            label: `Ban ${label}? They will act as logged out until the ban is removed.`,
            button: "Ban",
            run: () => run(async () => {
                // Already banned counts as done
                await API.banUser(String(target.id)).catch((e) => {
                    if (!(e instanceof ApiError && e.status === 409)) throw e;
                });
                await API.deleteReport(report.id);
                hideReport(report.id);
            }, `${label} has been banned`, target),
        });
    }

    /** Asks to delete a post or a comment, then deletes it: its reports go with it. */
    function confirmDelete(target: ReportTargetRef) {
        const label = targetLabel(target);
        setConfirming({
            label: `Delete ${label}? This can't be undone.`,
            button: "Delete",
            run: () => run(async () => {
                await (target.type === "post" ? API.deletePost(Number(target.id)) : API.deleteComment(Number(target.id)));
                hideTarget(target);
            }, `${label} has been deleted`, target),
        });
    }

    /** The list, or what's shown instead. */
    function content() {
        if (total === undefined && !error) return <div className="reports-list" aria-busy="true" aria-label="Loading reports">
            {Array.from({ length: SKELETONS }, (_, i) => <ReportSkeleton key={i} />)}
        </div>;
        if (error && reports.length === 0) return <Typography variant="caption" align="center" className="reports-status">Couldn't load the reports.</Typography>;
        if (reports.length === 0) return <Typography variant="caption" align="center" className="reports-status">No reports to review.</Typography>;

        return (
            <div className="reports-list">
                {reports.map((report) => {
                    const target = targetOf(report.target);
                    const label = targetLabel(target);

                    return (
                        <article className="report-item" key={report.id} aria-label={`Report of ${label}`}>
                            <div className="report-item-header">
                                <Typography variant="label" className="report-item-target">{label}</Typography>
                                <Menu.Root>
                                    <Menu.Trigger>
                                        <button type="button" className="report-item-menu" aria-label="Report menu" title="Report menu">
                                            <Icon icon={EllipsisIcon} />
                                        </button>
                                    </Menu.Trigger>
                                    <Menu.Content align="end">
                                        <Menu.Item icon={ViewIcon} onSelect={() => view(target)}>{VIEW_LABELS[target.type]}</Menu.Item>
                                        <Menu.Item icon={CheckmarkCircle02Icon} onSelect={() => dismiss(report)}>Dismiss</Menu.Item>
                                        {target.type === "user" && <Menu.Item icon={UserBlock01Icon} onSelect={() => confirmBan(report, target)}>Ban User</Menu.Item>}
                                        {target.type === "post" && <Menu.Item icon={Delete02Icon} onSelect={() => confirmDelete(target)}>Delete Post</Menu.Item>}
                                        {target.type === "comment" && <Menu.Item icon={Delete02Icon} onSelect={() => confirmDelete(target)}>Delete Comment</Menu.Item>}
                                    </Menu.Content>
                                </Menu.Root>
                            </div>
                            <Typography className="report-item-reason">{report.reason}</Typography>
                            <Typography variant="caption" className="report-item-meta">{`Reported by @${report.reporter} · ${Format.timeAgo(report.creationDate)}`}</Typography>
                        </article>
                    );
                })}
                {nextCursor && !error && <>
                    <div ref={end} aria-hidden="true" />
                    <ReportSkeleton />
                </>}
                {error && <Typography variant="caption" align="center" className="reports-status">Couldn't load more reports.</Typography>}
            </div>
        );
    }

    return (
        <div className="settings-page reports-settings">
            <section>
                <Select
                    label="Reported"
                    options={TYPE_OPTIONS}
                    value={type ?? "all"}
                    onChange={(value) => setType(value === "all" ? null : value as TargetType)}
                />
                {total !== undefined && <Typography variant="caption">{total === 1 ? "1 report" : `${Format.count(total)} reports`}</Typography>}
            </section>

            {content()}

            {confirming && <Notification
                label={confirming.label}
                destructive
                modal
                buttons={[
                    { label: "Cancel", variant: "secondary" },
                    { label: confirming.button, onClick: confirming.run },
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

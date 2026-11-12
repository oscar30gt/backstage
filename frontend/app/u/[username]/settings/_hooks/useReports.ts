import { useState } from "react";

import { usePagedList } from "@/hooks/usePagedList";
import { API } from "@/lib/api/endpoints";
import { type ReportRes, type ReportTarget, type TargetType } from "@/lib/api/types";

/**
 * What a report is about, flattened: the kind of thing and its username or id.
 */
export interface ReportTargetRef {

    /**
     * Kind of thing reported.
     */
    type: TargetType;

    /**
     * Username of a user, id of the rest.
     */
    id: string | number;
}

/** The kind and id of what a report is about. */
export function targetOf(target: ReportTarget): ReportTargetRef {
    if ("user" in target) return { type: "user", id: target.user };
    if ("post" in target) return { type: "post", id: target.post };
    if ("comment" in target) return { type: "comment", id: target.comment };
    return { type: "date", id: target.date };
}

/** Whether two targets are the same thing. */
const sameTarget = (a: ReportTargetRef, b: ReportTargetRef) => a.type === b.type && a.id === b.id;

/**
 * Hook that loads the reports made to the admins, newest first and one page at a time,
 * optionally only those of a kind of target. Reports resolved here are hidden without loading
 * the list again.
 *
 * @param type kind of target to list, `null` for all.
 * @returns the list as `usePagedList` gives it (`reports` are its items), plus:
 * - `total`: how many match, minus the ones resolved here. `undefined` while loading.
 * - `hideReport`: hides one report, e.g. once dismissed.
 * - `hideTarget`: hides every report of a target, e.g. once it's deleted (its reports go with it).
 *
 * @example
 * const { reports, loadMore, hideReport } = useReports("post");
 */
export function useReports(type: TargetType | null) {

    const [total, setTotal] = useState<{ type: TargetType | null; value: number }>();
    const [hiddenReports, setHiddenReports] = useState<number[]>([]);
    const [hiddenTargets, setHiddenTargets] = useState<ReportTargetRef[]>([]);

    const { items, ...list } = usePagedList<ReportRes, number>(
        `reports:${type ?? "all"}`,
        async (after) => {
            const page = await API.listReports({ type: type ?? undefined, after });
            if (!after) setTotal({ type, value: page.total });
            return { items: page.reports, nextCursor: page.nextCursor };
        },
        "Couldn't load the reports",
    );

    const reports = items.filter((report) => !hiddenReports.includes(report.id)
        && !hiddenTargets.some((target) => sameTarget(target, targetOf(report.target))));
    const hidden = items.length - reports.length;

    return {
        reports,
        total: total?.type === type ? Math.max(0, total.value - hidden) : undefined,
        hideReport: (id: number) => setHiddenReports((ids) => [...ids, id]),
        hideTarget: (target: ReportTargetRef) => setHiddenTargets((targets) => [...targets, target]),
        ...list,
    };
}

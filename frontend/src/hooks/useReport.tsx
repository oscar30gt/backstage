"use client";

import { AlertCircleIcon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

import { Notification } from "@/components/notification";
import { useIsLoggedIn } from "@/contexts/session-context";
import { ApiError } from "@/lib/api/endpoints";
import { errorMessage } from "@/lib/errors";

/** Reasons offered when reporting a post or a comment, sent as the report's reason. */
export const REPORT_REASONS = [
    "Offensive Content",
    "Spam or Scam",
    "False Information",
    "Other",
];

/** Reasons offered when reporting a user. */
export const USER_REPORT_REASONS = [
    "Offensive Content",
    "Spam or Scam",
    "Fake Account or Impersonation",
    "Harassment or Bullying",
    "Other",
];

/**
 * What `useReport` reports, and how it asks for it.
 */
export interface ReportOptions {

    /**
     * What's reported, for the messages, e.g. `"post"`: "This post no longer exists".
     */
    noun: string;

    /**
     * Sends the report with the picked reason, e.g. `(reason) => API.reportPost(id, { reason })`.
     */
    send: (reason: string) => Promise<unknown>;

    /**
     * Reasons offered. Defaults to `REPORT_REASONS`.
     */
    reasons?: string[];

    /**
     * Question above the reasons. Defaults to `"Why are you reporting this <noun>?"`.
     */
    question?: string;

    /**
     * Shown once it's reported. Defaults to `"The <noun> has been reported"`.
     */
    success?: string;
}

/** Clear message for the errors a report can run into, the rest keep the backend's message. */
function reportError(e: unknown, noun: string): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return `Log in to report ${noun}s`;
        if (e.status === 404) return `This ${noun} no longer exists`;
        if (e.status === 409) return `You already reported this ${noun}`;
    }
    return errorMessage(e);
}

/**
 * Hook that reports something to the admins: the reasons to pick from, then how it went, as
 * notifications. Reporting needs a session, so guests go to the login instead.
 *
 * @returns
 * - `open`: shows the reasons, or goes to the login without a session.
 * - `dialog`: the notifications open now, to render next to what's reported.
 *
 * @example
 * const report = useReport({ noun: "post", send: (reason) => API.reportPost(post.id, { reason }) });
 * <Menu.Item onSelect={report.open}>Report Post</Menu.Item>
 * {report.dialog}
 */
export function useReport({ noun, send, reasons = REPORT_REASONS, question, success }: ReportOptions): { open: () => void; dialog: ReactNode } {

    const router = useRouter();
    const loggedIn = useIsLoggedIn();
    const [picking, setPicking] = useState(false);
    // How the report went, once sent
    const [result, setResult] = useState<{ label: string; failed: boolean } | null>(null);

    function open() {
        if (loggedIn === false) router.push("/login");
        else setPicking(true);
    }

    async function report(reason: string) {
        try {
            await send(reason);
            setResult({ label: success ?? `The ${noun} has been reported`, failed: false });
        } catch (e) {
            setResult({ label: reportError(e, noun), failed: true });
        }
    }

    const dialog = <>
        {picking && <Notification
            label={question ?? `Why are you reporting this ${noun}?`}
            modal
            buttons={[
                ...reasons.map((reason) => ({ label: reason, onClick: () => report(reason) })),
                { label: "Cancel", variant: "secondary" as const },
            ]}
            onClose={() => setPicking(false)}
        />}

        {result && <Notification
            label={result.label}
            icon={result.failed ? AlertCircleIcon : CheckmarkCircle02Icon}
            destructive={result.failed}
            onClose={() => setResult(null)}
        />}
    </>;

    return { open, dialog };
}

import { SubmitEvent, useState } from "react";
import { Button } from "../../../../components/button";
import { FormError } from "../../../../components/forms/formError";
import { Profiles } from "../../../../lib/users";
import { ApiError } from "../../../../lib/users/api";
import { errorMessage } from "../../../login/flow";
import "./reportForm.css";

/** Longest reason the backend accepts. */
const MAX_REASON_LENGTH = 1000;

/** Props of `ReportForm`. */
export interface ReportFormProps {
    /** User being reported. */
    username: string;
    /** Called once the report is sent. */
    onSent: () => void;
    /** Called when the user gives up. */
    onCancel: () => void;
}

/** Clear message for the errors a report can run into, the rest keep the backend's message. */
function reportError(e: unknown): string {
    if (e instanceof ApiError) {
        if (e.status === 401) return "Log in to report users";
        if (e.status === 404) return "This user no longer exists";
        if (e.status === 409) return "You already reported this user";
    }
    return errorMessage(e);
}

/**
 * Form inside the report modal: a reason, and a button to send it to the admins.
 * It keeps its own state, so it starts empty each time the modal opens.
 */
export function ReportForm({ username, onSent, onCancel }: ReportFormProps) {
    const [reason, setReason] = useState("");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    async function submit(e: SubmitEvent) {
        e.preventDefault();
        setSending(true);
        setError("");
        try {
            await Profiles.report(username, reason.trim());
            onSent();
        } catch (e) {
            setError(reportError(e));
            setSending(false);
        }
    }

    return <form className="report-form" onSubmit={submit}>
        <textarea
            aria-label="Reason"
            placeholder="Tell us what's wrong"
            maxLength={MAX_REASON_LENGTH}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
        />
        <p className="counter">{reason.length}/{MAX_REASON_LENGTH}</p>
        <FormError message={error} />
        <div className="actions">
            <Button label="Cancel" style="secondary" onClick={onCancel} disabled={sending} />
            <Button
                label={sending ? "Sending..." : "Send report"}
                type="submit"
                disabled={sending || !reason.trim()}
            />
        </div>
    </form>;
}
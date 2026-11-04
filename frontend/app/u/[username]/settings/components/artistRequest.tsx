import { useEffect, useState } from "react";
import { Button } from "../../../../../components/button";
import { FormError } from "../../../../../components/forms/formError";
import { API } from "../../../../../lib/api/endpoints";
import type { ArtistRequestRes as Request } from "../../../../../lib/api/types";
import { errorMessage } from "../../../../login/flow";

/**
 * Artist request of the logged user, for their own profile: ask admins for an artist profile,
 * cancel a pending request, or delete a rejected one to ask again.
 */
export function ArtistRequest() {
    // undefined while loading
    const [status, setStatus] = useState<Request["status"]>();
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let current = true;
        API.getMyArtistRequest()
            .then(({ artistRequest }) => { if (current) setStatus(artistRequest.status); })
            .catch((e) => { if (current) setError(errorMessage(e)); });
        return () => { current = false; };
    }, []);

    /** Sends a change and, once the backend accepts it, shows `next`. */
    async function change(send: () => Promise<void>, next: Request["status"]) {
        setSending(true);
        setError("");
        try {
            await send();
            setStatus(next);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setSending(false);
        }
    }

    return <div>
        <h2>Artist profile</h2>
        {status === null && <>
            <p>Request an artist profile. An administrator will review your request.</p>
            <Button
                label={sending ? "Sending request..." : "Request artist profile"}
                style="secondary"
                size="medium"
                disabled={sending}
                onClick={() => change(API.askToBeArtist, "pending")}
            />
        </>}
        {status === "pending" && <>
            <p>Your request is pending administrator approval.</p>
            <Button
                label={sending ? "Cancelling..." : "Cancel request"}
                style="secondary"
                size="medium"
                disabled={sending}
                onClick={() => change(API.deleteMyArtistRequest, null)}
            />
        </>}
        {status === "rejected" && <>
            <p>Your request was rejected. Delete it to ask again.</p>
            <Button
                label={sending ? "Deleting..." : "Delete request"}
                style="secondary"
                size="medium"
                disabled={sending}
                onClick={() => change(API.deleteMyArtistRequest, null)}
            />
        </>}
        <FormError message={error} />
    </div>;
}

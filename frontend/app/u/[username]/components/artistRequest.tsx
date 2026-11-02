import { useState } from "react";
import { Button } from "../../../../components/button";
import { FormError } from "../../../../components/forms/formError";
import { Profiles, type UserProfile } from "../../../../lib/users";
import { errorMessage } from "../../../login/flow";

type Props = {
    state: UserProfile["artistRequest"];
    onRequested: (profile: UserProfile) => void;
};

/** Lets the owner submit an artist request, which remains pending for admin review. */
export function ArtistRequest({ state, onRequested }: Props) {
    const [requesting, setRequesting] = useState(false);
    const [error, setError] = useState("");

    async function requestArtist() {
        setRequesting(true);
        setError("");
        try {
            onRequested(await Profiles.requestArtist());
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setRequesting(false);
        }
    }

    return <div>
        <h2>Artist profile</h2>
        {state === "accepted" && <p>You are already an artist.</p>}
        {state === "pending" && <p>Your request is pending administrator approval.</p>}
        {state === null || state === undefined ? <>
            <p>Request an artist profile. An administrator will review your request.</p>
            <Button
                label={requesting ? "Sending request..." : "Request artist profile"}
                style="secondary"
                size="medium"
                disabled={requesting}
                onClick={requestArtist}
            />
        </> : null}
        <FormError message={error} />
    </div>;
}

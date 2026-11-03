import { useState } from "react";
import { ImagePicker } from "../../../../../components/forms/imagePicker";
import { FormError } from "../../../../../components/forms/formError";
import { errorMessage } from "../../../../login/flow";

/** Props of `AvatarForm`. */
export interface AvatarFormProps {
    /** Current picture of the logged in user, `null` if none. */
    avatarUrl: string | null;
    /**
     * Saves a new picture (a URL, possibly local), or removes it with `null`. The form waits
     * for it and shows its error if it throws. See `update` in `useProfile`.
     */
    onSave: (avatarUrl: string | null) => Promise<unknown>;
}

/**
 * Changes the picture of the logged in account: picking one saves it right away (and deletes
 * the old one), the picker's remove button leaves it without picture.
 */
export function AvatarForm({ avatarUrl, onSave }: AvatarFormProps) {
    // Picked picture shown while it's being saved, so the change is visible straight away
    const [pending, setPending] = useState<string | null>(null);
    const [removing, setRemoving] = useState(false);
    const [error, setError] = useState("");
    const busy = !!pending || removing;

    async function save(picture: string | null) {
        setError("");
        try {
            await onSave(picture);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setPending(null);
            setRemoving(false);
        }
    }

    function pick(url: string) {
        setPending(url);
        save(url);
    }

    function remove() {
        setRemoving(true);
        save(null);
    }

    return <div>
        <ImagePicker
            label={pending ? "Saving..." : removing ? "Removing..." : avatarUrl ? "Change picture" : "Add a picture"}
            value={pending ?? avatarUrl}
            onPick={pick}
            onClear={remove}
            busy={busy}
            round
        />
        <FormError message={error} />
    </div>;
}

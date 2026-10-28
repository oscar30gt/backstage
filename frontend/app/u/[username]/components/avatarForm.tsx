import { useState } from "react";
import { ImagePicker } from "../../../../components/forms/imagePicker";
import { FormError } from "../../../../components/forms/formError";
import { Profiles, UserProfile } from "../../../../lib/users";
import { errorMessage } from "../../../login/flow";

/** Props of `AvatarForm`. */
export interface AvatarFormProps {
    /** Current picture of the logged in user, `null` if none. */
    avatar: string | null;
    /** Called with the saved profile after changing or removing the picture. */
    onSaved: (profile: UserProfile) => void;
}

/**
 * Changes the picture of the logged in account: picking one saves it right away (and deletes
 * the old one), the picker's remove button leaves it without picture.
 */
export function AvatarForm({ avatar, onSaved }: AvatarFormProps) {
    // Picked picture shown while it's being saved, so the change is visible straight away
    const [pending, setPending] = useState<string | null>(null);
    const [removing, setRemoving] = useState(false);
    const [error, setError] = useState("");
    const busy = !!pending || removing;

    async function save(task: () => Promise<UserProfile>) {
        setError("");
        try {
            onSaved(await task());
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setPending(null);
            setRemoving(false);
        }
    }

    function pick(url: string) {
        setPending(url);
        save(() => Profiles.setAvatar(url));
    }

    function remove() {
        setRemoving(true);
        save(() => Profiles.removeAvatar());
    }

    return <div>
        <ImagePicker
            label={pending ? "Saving..." : removing ? "Removing..." : avatar ? "Change picture" : "Add a picture"}
            value={pending ?? avatar}
            onPick={pick}
            onClear={remove}
            busy={busy}
            round
        />
        <FormError message={error} />
    </div>;
}

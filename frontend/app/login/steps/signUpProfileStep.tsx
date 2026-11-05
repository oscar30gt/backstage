import { SubmitEvent } from "react";
import { Button } from "../../../components/buttons/button";
import { Textfield, TextfieldHint } from "../../../components/forms/textfield";
import { ImagePicker } from "../../../components/forms/imagePicker";
import { BottomActions } from "../../../components/layout/bottomActions";
import { SlideItem } from "../../../components/animation/slideItem";
import { UsernameAvailability, useUsernameAvailability } from "../hooks/useUsernameAvailability";
import { FormStepProps } from "../flow";

/** Icon and message shown at the end of the username field for each availability. */
const USERNAME_HINTS: Partial<Record<UsernameAvailability, TextfieldHint>> = {
    invalid: { icon: "ti-alert-triangle", level: "warn", text: "3 to 30 lowercase letters, digits or underscores" },
    checking: null,
    available: { icon: "ti-circle-check", level: "success", text: "Available" },
    taken: { icon: "ti-circle-x", level: "error", text: "Already taken" },
    unknown: { icon: "ti-wifi-off", level: "warn", text: "Couldn't check it, it will be checked at the end" },
};

/** Props of `SignUpProfileStep`. */
export interface SignUpProfileStepProps extends FormStepProps {
    /** Called once the username is valid and not taken. */
    onNext: () => void;
}

/**
 * Second sign up screen, "How should we call you?": username, checked while typing,
 * an optional full name that defaults to the username, and an optional picture.
 * The picture starts as the one from Google or Spotify, if any. A picked one is uploaded
 * on the last screen, when the profile is created.
 */
export function SignUpProfileStep({ form, update, onNext }: SignUpProfileStepProps) {
    const availability = useUsernameAvailability(form.username);
    // If it couldn't be checked, let the user go on: creating the profile checks it again
    const canContinue = availability === "available" || availability === "unknown";

    function submit(e: SubmitEvent) {
        e.preventDefault();
        if (canContinue) onNext();
    }

    return <form onSubmit={submit}>
        <SlideItem index={0}>
            <Textfield
                label="Username"
                placeholder="Username"
                value={form.username}
                // Usernames are lowercase, so typing is forgiving
                onChange={(username) => update({ username: username.toLowerCase() })}
                hint={USERNAME_HINTS[availability]}
            />
        </SlideItem>
        <SlideItem index={1}>
            {/* The username shows as placeholder: it's what's used if this is left empty */}
            <Textfield
                label="Full name"
                placeholder={form.username || "Full name (optional)"}
                value={form.name}
                onChange={(name) => update({ name })}
            />
        </SlideItem>
        <SlideItem index={2}>
            <ImagePicker
                label={form.avatarUrl ? "Change picture" : "Profile Picture (optional)"}
                value={form.avatarUrl}
                onPick={(avatarUrl) => update({ avatarUrl })}
                onClear={() => update({ avatarUrl: null })}
                round
            />
        </SlideItem>

        <BottomActions>
            <SlideItem index={3}>
                <Button label="Next" type="submit" fill disabled={!canContinue} />
            </SlideItem>
        </BottomActions>
    </form>;
}

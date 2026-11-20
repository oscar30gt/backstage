import { Alert02Icon, CancelCircleIcon, CheckmarkCircle02Icon, WifiOff01Icon } from "@hugeicons/core-free-icons";
import { type SubmitEvent } from "react";

import { SlideItem } from "@/components/animation";
import { Button } from "@/components/buttons";
import { ImagePicker, Textfield, type TextfieldHint } from "@/components/forms";
import { BottomActions } from "@/components/layout";

import { type UsernameAvailability, useUsernameAvailability } from "../_hooks/useUsernameAvailability";
import { type FormStepProps } from "../_utils/flow";

/** Icon and message shown at the end of the username field for each availability. */
const USERNAME_HINTS: Partial<Record<UsernameAvailability, TextfieldHint>> = {
    invalid: { icon: Alert02Icon, level: "warn", text: "3 to 30 lowercase letters, digits or underscores" },
    checking: null,
    available: { icon: CheckmarkCircle02Icon, level: "success", text: "Available" },
    taken: { icon: CancelCircleIcon, level: "error", text: "Already taken" },
    unknown: { icon: WifiOff01Icon, level: "warn", text: "Couldn't check it, it will be checked at the end" },
};

/**
 * Props for the `SignUpProfileStep` component.
 */
export interface SignUpProfileStepProps extends FormStepProps {

    /**
     * Called once the username is valid and not taken.
     */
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

    return (
        <form onSubmit={submit}>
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
        </form>
    );
}

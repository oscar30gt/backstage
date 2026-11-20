import { SlideItem } from "@/components/animation";
import { Button } from "@/components/buttons";
import { BottomActions } from "@/components/layout";

/**
 * Props for the `WelcomeStep` component.
 */
export interface WelcomeStepProps {

    /**
     * Called when the user picks "Log In".
     */
    onLogIn: () => void;

    /**
     * Called when the user picks "Sign Up".
     */
    onSignUp: () => void;
}

/**
 * First screen: choose between logging in and signing up.
 */
export function WelcomeStep({ onLogIn, onSignUp }: WelcomeStepProps) {

    // BottomActions stacks upwards, so "Sign Up" (first) ends up at the bottom
    return (
        <BottomActions>
            <SlideItem index={1}>
                <Button label="Sign Up" variant="secondary" fill onClick={onSignUp} />
            </SlideItem>
            <SlideItem index={0}>
                <Button label="Log In" variant="primary" fill onClick={onLogIn} />
            </SlideItem>
        </BottomActions>
    );
}

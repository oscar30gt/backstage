import { Button } from "../../../components/buttons/button";
import { BottomActions } from "../../../components/layout/bottomActions";
import { SlideItem } from "../../../components/animation/slideItem";

/** 
 * Props of `WelcomeStep`. 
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
    return <BottomActions>
        <SlideItem index={1}>
            <Button label="Sign Up" style="secondary" fill onClick={onSignUp} />
        </SlideItem>
        <SlideItem index={0}>
            <Button label="Log In" style="primary" fill onClick={onLogIn} />
        </SlideItem>
    </BottomActions>;
}

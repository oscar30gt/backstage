import { SlideItem } from "@/components/animation";
import { Button } from "@/components/buttons";
import { BottomActions } from "@/components/layout";

import { useOpen } from "../flow";

/**
 * First screen: choose between logging in and signing up.
 */
export function StartPage() {

    const open = useOpen();

    // BottomActions stacks upwards, so "Sign Up" (first) ends up at the bottom
    return (
        <BottomActions>
            <SlideItem index={1}>
                <Button label="Sign Up" variant="secondary" fill onClick={() => open("signup")} />
            </SlideItem>
            <SlideItem index={0}>
                <Button label="Log In" variant="primary" fill onClick={() => open("login")} />
            </SlideItem>
        </BottomActions>
    );
}

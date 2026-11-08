import { useRouter } from "next/navigation";
import { SlideItem } from "../../../components/animation/slideItem";
import { Button } from "../../../components/buttons/button";
import { BottomActions } from "../../../components/layout/bottomActions";

/**
 * Last screen, after logging in or signing up. Its greeting is the page title,
 * so it only holds the button that goes to the home page.
 */
export function DoneStep() {

    const router = useRouter();

    return <BottomActions>
        <SlideItem index={0}>
            <Button label="Done" fill onClick={() => router.push("/")} />
        </SlideItem>
    </BottomActions>;
}

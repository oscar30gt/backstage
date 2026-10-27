import { useRouter } from "next/navigation";
import { Button } from "../../../components/button";
import { BottomActions } from "../../../components/layout/bottomActions";
import { SlideItem } from "../../../components/animation/slideItem";

/**
 * Last screen, after logging in or signing up. Its greeting is the page title,
 * so it only holds the button that goes to the home page.
 */
export function DoneStep() {
    const router = useRouter();

    return <BottomActions>
        <SlideItem index={0}>
            <Button label="Done" onClick={() => router.push("/")} />
        </SlideItem>
    </BottomActions>;
}

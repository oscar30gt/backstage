import { BottomActions } from "@/components/layout";
import { NavigationSkeleton } from "@/components/navigation";
import { Skeleton } from "@/components/skeleton";

import { HorizontalTicketSkeleton } from "./horizontal-ticket/HorizontalTicket";

/**
 * Placeholder of the new post's first step while the page loads: the ticket of its picture,
 * its fields and the button at the bottom, laid out like `DetailsStep`.
 *
 * @example
 * if (!me) return <div id="new-post-page"><NewPostSkeleton /></div>;
 */
export function NewPostSkeleton() {

    return (
        <NavigationSkeleton label="Loading new post">
            <div className="new-post-step">
                <HorizontalTicketSkeleton />
                <Skeleton textfield />
                <div className="new-post-row">
                    <Skeleton textfield />
                    <Skeleton textfield />
                </div>
                <Skeleton textfield />
                <BottomActions>
                    <Skeleton button="large" />
                </BottomActions>
            </div>
        </NavigationSkeleton>
    );
}

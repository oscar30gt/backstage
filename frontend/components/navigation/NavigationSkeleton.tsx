import "./navigationSkeleton.css";

import { type ReactNode } from "react";

import { Skeleton } from "@/components/skeleton";

/**
 * Props for the `NavigationSkeleton` component.
 */
export interface NavigationSkeletonProps {

    /**
     * What the page will hold, made of skeletons.
     */
    children: ReactNode;

    /**
     * What's loading, read by assistive tech, e.g. `"Loading settings"`.
     */
    label: string;
}

/**
 * Placeholder of a `NavigationView` while what it needs loads: its header (the back button and
 * a centered title) and a page holding `children`, with the same sizes and gutters.
 *
 * @example
 * if (!me) return <div id="new-post-page">
 *     <NavigationSkeleton label="Loading new post"><Skeleton textfield /></NavigationSkeleton>
 * </div>;
 */
export function NavigationSkeleton({ children, label }: NavigationSkeletonProps) {

    return (
        <div className="backstage-navigation-skeleton">
            <div className="navigation-skeleton-header">
                <Skeleton radius="full" className="navigation-skeleton-back" />
                <Skeleton text="body" width="7rem" align="center" />
            </div>
            <main className="navigation-skeleton-page" aria-busy="true" aria-label={label}>
                {children}
            </main>
        </div>
    );
}

import "./skeleton.css";

/**
 * Props of `Skeleton`.
 */
export interface SkeletonProps {

    /**
     * Roundness of its corners. Defaults to `"medium"`.
     */
    radius?: "small" | "medium" | "large" | "full";

    /**
     * Extra classes, e.g. to give it the size of what it stands for.
     */
    className?: string;
}

/**
 * Shimmering placeholder for content that's still loading. Its size comes from CSS.
 *
 * @example
 * <Skeleton radius="full" className="backstage-avatar" />
 */
export function Skeleton({ radius = "medium", className = "" }: SkeletonProps) {

    return <div className={`backstage-skeleton ${className}`.trim()} data-radius={radius} />;
}

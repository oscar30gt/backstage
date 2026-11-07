import "./skeleton.css";

/**
 * Props of `BackstageSkeleton`.
 */
export interface SkeletonProps {

    /**
     * Radius of the skeleton. Defaults to "medium" if not specified.
     */
    radius?: "large" | "medium" | "small" | "full";

    className?: string;
}

/**
 * A customizable skeleton component that is used to show a placeholder 
 * for content that is being loaded.
 */
export function BackstageSkeleton({ 
    radius = "medium",
    className = "",
}: SkeletonProps) {
    return <div className={`backstage-skeleton radius-${radius} ${className}`} />;
}
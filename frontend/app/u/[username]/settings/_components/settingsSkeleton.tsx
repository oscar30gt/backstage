import { Skeleton } from "../../../../../components/skeleton/skeleton";
import "./settingsSkeleton.css";

/** Rows that stand in for the settings while they load, as many as the home page has. */
const ROWS = 8;

/** Widths of the rows' labels, so they don't all look the same. */
const LABEL_WIDTHS = ["5rem", "9rem", "7rem", "6.5rem"];

/**
 * Placeholder of the settings' home while they load: its list of sections, each with an icon
 * and a label, split by lines. Goes inside a `NavigationSkeleton`.
 *
 * @example
 * <NavigationSkeleton label="Loading settings"><SettingsSkeleton /></NavigationSkeleton>
 */
export function SettingsSkeleton() {

    return <div className="settings-skeleton">
        {Array.from({ length: ROWS }, (_, i) => <div className="settings-skeleton-row" key={i}>
            <Skeleton radius="small" className="settings-skeleton-icon" />
            <Skeleton text="body" width={LABEL_WIDTHS[i % LABEL_WIDTHS.length]} />
        </div>)}
    </div>;
}

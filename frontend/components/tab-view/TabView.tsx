"use client";

import "./tabView.css";

import {
    type AnimationEvent,
    type KeyboardEvent,
    type ReactNode,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from "react";

import { Typography } from "@/components/typography";

/**
 * A tab of a `TabView`.
 */
export interface Tab {

    /**
     * Text of the tab.
     */
    label: string;

    /**
     * Content shown while the tab is selected.
     */
    content: ReactNode;
}

/**
 * Props for the `TabView` component.
 */
export interface TabViewProps {

    /**
     * What the tabs choose between, read by assistive tech, e.g. `"Post type"`.
     */
    label: string;

    /**
     * Tabs, in the order they're shown.
     */
    tabs: Tab[];

    /**
     * Index of the tab selected at first. Defaults to the first one.
     */
    defaultSelected?: number;

    /**
     * Called when another tab is selected, with its index.
     */
    onSelect?: (index: number) => void;

    /**
     * Extra classes for the wrapper.
     */
    className?: string;
}

/**
 * Centered tabs with the content of the selected one under them. Switching tabs, the old
 * content fades out moving a bit to one side while the new one fades in from the other.
 *
 * Each tab's content is mounted the first time it's selected and kept (hidden) after,
 * so whatever it loads isn't loaded again every time it's shown.
 *
 * @example
 * <TabView label="Profile sections" defaultSelected={1} tabs={[
 *     { label: "Activity", content: <FollowingSection isOwn username={username} /> },
 *     { label: "My announcements", content: <ArtistPosts posts={posts} artistName={name} /> },
 * ]} />
 */
export function TabView({ label, tabs, defaultSelected = 0, onSelect, className = "" }: TabViewProps) {

    const id = useId();
    const [selected, setSelected] = useState(defaultSelected);
    // The tab fading out while the switch animates, if any
    const [leaving, setLeaving] = useState<number | null>(null);
    // "next" when the new tab is to the right of the old one: the content moves left
    const [direction, setDirection] = useState<"next" | "previous">("next");
    const [visited, setVisited] = useState(() => new Set([defaultSelected]));
    const buttons = useRef<(HTMLButtonElement | null)[]>([]);
    const tabList = useRef<HTMLDivElement>(null);
    // Where the underline is, under the selected tab. `null` until it's measured
    const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
    // The underline only slides once a tab is picked, not when it first appears
    const [slides, setSlides] = useState(false);

    // Measured again whenever the tabs change size, e.g. when the font loads
    useLayoutEffect(() => {
        const list = tabList.current;
        if (!list) return;
        function measure() {
            const button = buttons.current[selected];
            if (button) setIndicator({ left: button.offsetLeft, width: button.offsetWidth });
        }
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(list);
        return () => observer.disconnect();
    }, [selected, tabs.length]);

    function select(index: number) {
        if (index === selected) return;
        setSlides(true);
        setDirection(index > selected ? "next" : "previous");
        setLeaving(selected);
        setSelected(index);
        setVisited((current) => current.has(index) ? current : new Set(current).add(index));
        onSelect?.(index);
    }

    /** Arrows, Home and End move between the tabs, as assistive tech expects from a tab list. */
    function onKeyDown(event: KeyboardEvent) {
        const last = tabs.length - 1;
        const next = {
            ArrowRight: selected === last ? 0 : selected + 1,
            ArrowLeft: selected === 0 ? last : selected - 1,
            Home: 0,
            End: last,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next);
        buttons.current[next]?.focus();
    }

    function onLeaveEnd(event: AnimationEvent) {
        // Animations of the content bubble up too, only the panel's own one counts
        if (event.target === event.currentTarget) setLeaving(null);
    }

    return (
        <div className={`backstage-tab-view ${className}`.trim()}>
            <div ref={tabList} className="tab-view-tabs" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
                {tabs.map((tab, index) => <button
                    key={index}
                    ref={(button) => { buttons.current[index] = button; }}
                    type="button"
                    role="tab"
                    id={`${id}-tab-${index}`}
                    aria-selected={index === selected}
                    aria-controls={`${id}-panel-${index}`}
                    tabIndex={index === selected ? 0 : -1}
                    // The bold text reserves its width, so selecting a tab doesn't move the others
                    data-label={tab.label}
                    onClick={() => select(index)}
                >
                    <Typography variant="label" bold={index === selected}>{tab.label}</Typography>
                </button>)}
                {indicator && <span
                    className="tab-view-indicator"
                    aria-hidden="true"
                    data-slides={slides || undefined}
                    style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }}
                />}
            </div>

            <div className="tab-view-panels" data-direction={direction}>
                {tabs.map((tab, index) => visited.has(index) && <div
                    key={index}
                    role="tabpanel"
                    id={`${id}-panel-${index}`}
                    aria-labelledby={`${id}-tab-${index}`}
                    hidden={index !== selected && index !== leaving}
                    data-state={index === leaving ? "leave" : index === selected && leaving !== null ? "enter" : undefined}
                    onAnimationEnd={index === leaving ? onLeaveEnd : undefined}
                >
                    {tab.content}
                </div>)}
            </div>
        </div>
    );
}

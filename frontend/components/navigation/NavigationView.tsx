"use client";

import "./navigationView.css";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type AnimationEvent, type ReactNode, useEffect, useRef, useState } from "react";

import { type IconShape } from "@/components/icon";

import { type Navigation, NavigationContext } from "./navigationContext";
import { NavigationHeader } from "./NavigationHeader";

/**
 * A page of a `NavigationView`.
 */
export interface NavigationPage {

    /**
     * Shown in the header while it's open.
     */
    title: string;

    /**
     * What the page shows.
     */
    content: ReactNode;
}

/**
 * Props for the `NavigationView` component.
 */
export interface NavigationViewProps {

    /**
     * Every page that can be opened, by id. Ids go in the URL, so keep them simple
     * (letters, numbers and `-`). Any page can be opened from any other, as deep as needed.
     */
    pages: Record<string, NavigationPage>;

    /**
     * Id of the first page, shown when the URL has no path. It's never written in the URL.
     */
    root: string;

    /**
     * Where the back arrow leads from the root page.
     */
    exitHref: string;

    /**
     * Icon of the button that leaves the view from the root page, e.g. `Cancel01Icon` for a form. Defaults to the back arrow.
     */
    exitIcon?: IconShape;
}

/** Query parameter that keeps the path, e.g. `?page=account/password`. */
const QUERY_PARAM = "page";

/** Which way the pages move: a page opened on top, or the top one closed. */
type Direction = "forward" | "back";

/**
 * Page sliding out during a transition.
 */
interface Leaving {

    /**
     * Path of the page that slides out.
     */
    path: string[];

    /**
     * Which way it goes.
     */
    direction: Direction;
}

const keyOf = (path: string[]) => path.join("/");

/** Whether `path` goes deeper than `prefix`, starting with all its pages. */
const isDeeper = (path: string[], prefix: string[]) =>
    path.length > prefix.length && prefix.every((id, i) => path[i] === id);

/**
 * Stack of pages with a shared header, like iOS settings: `NavigationLink`s open pages on top,
 * and the header's back arrow closes them. Pages slide in and out, and the header's title
 * changes with them.
 *
 * The open path lives in the URL (`?page=account/password`), so reloading keeps it, and each
 * page is a history entry: the browser's back button and swipe-back close pages too.
 *
 * Inside a page, `useNavigation` gives its path, links to other pages and `back`.
 *
 * Everything under the header is the page's `<main>`, so use it once, as the page's body.
 *
 * @example
 * <NavigationView root="settings" exitHref="/u/oscar" pages={{
 *     settings: { title: "Settings", content: <NavigationLink to="account">Account</NavigationLink> },
 *     account: { title: "Account", content: <AccountPage /> },
 * }} />
 */
export function NavigationView({ pages, root, exitHref, exitIcon }: NavigationViewProps) {

    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    // The path in the URL, up to the first id that isn't a page
    const ids = (searchParams.get(QUERY_PARAM) ?? "").split("/").filter(Boolean);
    const unknown = ids.findIndex((id) => id === root || !Object.hasOwn(pages, id));
    const path = unknown === -1 ? ids : ids.slice(0, unknown);
    const key = keyOf(path);

    // When the path changes, the page that was shown slides out
    const [shown, setShown] = useState(path);
    const [leaving, setLeaving] = useState<Leaving | null>(null);
    if (keyOf(shown) !== key) {
        setShown(path);
        setLeaving(
            isDeeper(path, shown) ? { path: shown, direction: "forward" }
                : isDeeper(shown, path) ? { path: shown, direction: "back" }
                    : null
        );
    }

    // Paths opened straight from the page under them: the history entry before them is that
    // page, so going back is the browser's back. The others (e.g. after a reload) replace it
    const enteredFromParent = useRef(new Set<string>());
    const previousKey = useRef(key);
    useEffect(() => {
        const parentKey = key.includes("/") ? key.slice(0, key.lastIndexOf("/")) : "";
        if (key && previousKey.current === parentKey) enteredFromParent.current.add(key);
        previousKey.current = key;
    }, [key]);

    const hrefOf = (path: string[]) =>
        path.length ? `${pathname}?${QUERY_PARAM}=${path.map(encodeURIComponent).join("/")}` : pathname;

    // Pages only change the query, so they go straight to the history instead of the router:
    // Next.js still updates `useSearchParams`, but doesn't wait for the server to render the
    // page again before the transition can start
    const navigationOf = (path: string[]): Navigation => ({
        path,
        hrefTo: (id) => hrefOf([...path, id]),
        open: (id) => window.history.pushState(null, "", hrefOf([...path, id])),
        back: () => {
            if (!path.length) router.push(exitHref);
            else if (enteredFromParent.current.has(keyOf(path))) router.back();
            else window.history.replaceState(null, "", hrefOf(path.slice(0, -1)));
        },
    });

    const pageOf = (path: string[]) => pages[path.at(-1) ?? root];

    // The leaving page first, the direction's CSS decides which one is on top
    const layers = [
        ...(leaving ? [{ path: leaving.path, leaving: true }] : []),
        { path, leaving: false },
    ];

    /** The page that came in is in place: the other one can go. */
    function endTransition(e: AnimationEvent) {
        // Animations of what's inside the page bubble up too
        if (e.target === e.currentTarget) setLeaving(null);
    }

    return (
        <div className="backstage-navigation-view" data-direction={leaving?.direction}>
            <NavigationHeader
                titles={layers.map((layer) => ({ key: keyOf(layer.path), title: pageOf(layer.path).title, leaving: layer.leaving }))}
                exitHref={path.length ? undefined : exitHref}
                exitIcon={exitIcon}
                onBack={navigationOf(path).back}
            />

            <main className="navigation-view-pages">
                {layers.map((layer) => <NavigationContext.Provider key={`page:${keyOf(layer.path)}`} value={navigationOf(layer.path)}>
                    <section
                        className="navigation-view-page"
                        data-leaving={layer.leaving || undefined}
                        inert={layer.leaving}
                        aria-hidden={layer.leaving || undefined}
                        onAnimationEnd={layer.leaving ? undefined : endTransition}
                    >
                        {pageOf(layer.path).content}
                    </section>
                </NavigationContext.Provider>)}
            </main>
        </div>
    );
}

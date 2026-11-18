"use client";

import "./navigationView.css";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type AnimationEvent, type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useState } from "react";

import { type IconShape } from "@/components/icon";
import { useIsDesktop } from "@/hooks/useIsDesktop";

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

    /**
     * When set, on desktop the root page is a sidebar, with the open page next to it, and this
     * page is the one open while the URL has no path, e.g. `"account"`. Pages opened from the
     * root are siblings there: going from one to another doesn't slide. Without it, the view is
     * a stack on every screen.
     */
    sidebarDefault?: string;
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

// ---- Sidebar ----

/**
 * Hook that keeps the sidebar's bubble under the link of the open page (the one with
 * `aria-current`, see `NavigationLink`), sliding from one link to the next as pages open. The
 * first time it's placed at once, and again whenever the sidebar changes size (e.g. when links
 * show up once the roles load, or the fonts load). Hidden while no link is the open page's.
 *
 * @param sidebar the sidebar it's placed in, its positioned container.
 * @param bubble the bubble.
 * @param key path of the open page: it moves when it changes.
 * @param shown whether there's a sidebar at all.
 */
function useSidebarBubble(sidebar: RefObject<HTMLElement | null>, bubble: RefObject<HTMLElement | null>, key: string, shown: boolean) {

    /** Puts it under the open page's link: sliding there, or straight there. */
    function place(slide: boolean) {
        const container = sidebar.current;
        const element = bubble.current;
        if (!container || !element) return;

        const link = container.querySelector<HTMLElement>("[aria-current='page']");
        element.toggleAttribute("data-hidden", !link);
        if (!link) return;

        const box = link.getBoundingClientRect();
        const origin = container.getBoundingClientRect();
        // Straight there: without its transition, applied before it's back
        if (!slide) element.style.transition = "none";
        element.style.translate = `${box.left - origin.left}px ${box.top - origin.top}px`;
        element.style.width = `${box.width}px`;
        element.style.height = `${box.height}px`;
        if (!slide) {
            void element.offsetWidth;
            element.style.removeProperty("transition");
        }
    }

    // Before painting, so it's never seen under the link that was open. Straight there the first time
    const placed = useRef(false);
    useLayoutEffect(() => {
        if (!shown) {
            placed.current = false;
            return;
        }
        place(placed.current);
        placed.current = true;
    }, [key, shown]);

    useEffect(() => {
        if (!shown || !sidebar.current) return;
        const observer = new ResizeObserver(() => place(false));
        observer.observe(sidebar.current);
        return () => observer.disconnect();
    }, [shown]);
}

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
 * With `sidebarDefault`, on desktop the root page stays on the left as a sidebar, where a bubble
 * marks the `NavigationLink` of the open page, sliding to the next one as another opens, and the
 * pages it opens show next to it. The
 * header shows the root's title over them, and leaves the view from them; it only goes back
 * from deeper pages, which still slide in and out next to the sidebar.
 *
 * Everything under the header is the page's `<main>`, so use it once, as the page's body.
 *
 * @example
 * <NavigationView root="settings" exitHref="/u/oscar" pages={{
 *     settings: { title: "Settings", content: <NavigationLink to="account">Account</NavigationLink> },
 *     account: { title: "Account", content: <AccountPage /> },
 * }} />
 */
export function NavigationView({ pages, root, exitHref, exitIcon, sidebarDefault }: NavigationViewProps) {

    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const desktop = useIsDesktop();
    const sidebar = desktop && sidebarDefault !== undefined && Object.hasOwn(pages, sidebarDefault);

    // The path in the URL, up to the first id that isn't a page. Next to the sidebar a page is
    // always open: the default one while the URL has none (without writing it there)
    const ids = (searchParams.get(QUERY_PARAM) ?? "").split("/").filter(Boolean);
    const unknown = ids.findIndex((id) => id === root || !Object.hasOwn(pages, id));
    const urlPath = unknown === -1 ? ids : ids.slice(0, unknown);
    const path = sidebar && !urlPath.length ? [sidebarDefault] : urlPath;
    const key = keyOf(path);

    // When the path changes, the page that was shown slides out. Not when the layout changes
    // too (e.g. once the screen's width is known), as the pages don't come from each other
    const [shown, setShown] = useState({ path, sidebar });
    const [leaving, setLeaving] = useState<Leaving | null>(null);
    if (keyOf(shown.path) !== key || shown.sidebar !== sidebar) {
        setShown({ path, sidebar });
        setLeaving(
            shown.sidebar !== sidebar ? null
                : isDeeper(path, shown.path) ? { path: shown.path, direction: "forward" }
                    : isDeeper(shown.path, path) ? { path: shown.path, direction: "back" }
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

    // Next to the sidebar, the pages it opens are the first ones: the header leaves the view from them
    const exits = path.length <= (sidebar ? 1 : 0);

    // Pages only change the query, so they go straight to the history instead of the router:
    // Next.js still updates `useSearchParams`, but doesn't wait for the server to render the
    // page again before the transition can start
    const navigationOf = (pagePath: string[]): Navigation => ({
        path: pagePath,
        hrefTo: (id) => hrefOf([...pagePath, id]),
        open: (id) => window.history.pushState(null, "", hrefOf([...pagePath, id])),
        isShownNext: (id) => sidebar && !pagePath.length && path[0] === id,
        back: () => {
            if (!pagePath.length) router.push(exitHref);
            else if (enteredFromParent.current.has(keyOf(pagePath))) router.back();
            else window.history.replaceState(null, "", hrefOf(pagePath.slice(0, -1)));
        },
    });

    const pageOf = (path: string[]) => pages[path.at(-1) ?? root];

    const sidebarElement = useRef<HTMLElement>(null);
    const bubble = useRef<HTMLSpanElement>(null);
    useSidebarBubble(sidebarElement, bubble, key, sidebar);

    // The leaving page first, the direction's CSS decides which one is on top
    const layers = [
        ...(leaving ? [{ path: leaving.path, leaving: true }] : []),
        { path, leaving: false },
    ];

    // Over the first pages next to the sidebar, the root's title: the sidebar already tells which one is open
    const titlePathOf = (path: string[]) => sidebar && path.length === 1 ? [] : path;

    /** The page that came in is in place: the other one can go. */
    function endTransition(e: AnimationEvent) {
        // Animations of what's inside the page bubble up too
        if (e.target === e.currentTarget) setLeaving(null);
    }

    return (
        <div className="backstage-navigation-view" data-direction={leaving?.direction} data-sidebar={sidebar || undefined}>
            <NavigationHeader
                titles={layers.map((layer) => ({ key: keyOf(titlePathOf(layer.path)), title: pageOf(titlePathOf(layer.path)).title, leaving: layer.leaving }))}
                exitHref={exits ? exitHref : undefined}
                exitIcon={exitIcon}
                onBack={navigationOf(path).back}
            />

            {sidebar && <NavigationContext.Provider value={navigationOf([])}>
                <aside ref={sidebarElement} className="navigation-view-sidebar">
                    <span ref={bubble} className="navigation-view-sidebar-bubble" aria-hidden="true" data-hidden />
                    {pageOf([]).content}
                </aside>
            </NavigationContext.Provider>}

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

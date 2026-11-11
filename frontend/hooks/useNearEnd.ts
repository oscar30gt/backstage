import { type DependencyList, useEffect, useRef } from "react";

/**
 * Hook that tells when the end of a list is about to show, to load its next page: put the ref
 * it returns on an empty element after the last item. It works with whatever scrolls the list,
 * the page or a panel inside it (e.g. a `Sheet`).
 *
 * It's watched again whenever `deps` change, so a page too short to fill the screen calls
 * `onNear` once more. Pass the number of items among them.
 *
 * @param onNear called when the element gets within `distance` pixels of the screen.
 * @param enabled whether to watch, e.g. only while there's a next page and the last one didn't fail.
 * @param deps what makes it check again, like an effect's.
 * @param distance how far from the screen it counts as near. Defaults to 120px.
 * @returns the ref of the element after the last item.
 *
 * @example
 * const end = useNearEnd(loadMore, !!nextCursor && !error, [loadMore, posts.length]);
 * {nextCursor && <div ref={end} aria-hidden="true" />}
 */
export function useNearEnd(onNear: () => void, enabled: boolean, deps: DependencyList, distance = 120) {

    const end = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = end.current;
        if (!element || !enabled) return;
        const observer = new IntersectionObserver(
            ([entry]) => { if (entry.isIntersecting) onNear(); },
            { rootMargin: `0px 0px ${distance}px` },
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, [enabled, distance, ...deps]);

    return end;
}

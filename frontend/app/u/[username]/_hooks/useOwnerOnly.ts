import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useLoggedUser } from "@/hooks/useLoggedUser";

/**
 * Options of `useOwnerOnly`.
 */
export interface OwnerOnlyOptions {

    /**
     * Whether only artists can see the page. Other users are sent to their profile.
     */
    artistOnly?: boolean;

    /**
     * While `true`, nobody is sent anywhere and the page isn't allowed yet, e.g. while
     * finishing a log in.
     */
    wait?: boolean;
}

/**
 * Hook that keeps a private page of a profile, e.g. `/u/:username/settings`, for its owner: without a
 * session it goes to the login, and on someone else's username it goes to their own.
 *
 * @param username owner of the page, from the URL.
 * @param page last part of the page's path, e.g. `"settings"`.
 * @returns whether the page can be shown.
 *
 * @example
 * const allowed = useOwnerOnly(username, "new", { artistOnly: true });
 */
export function useOwnerOnly(username: string, page: string, { artistOnly = false, wait = false }: OwnerOnlyOptions = {}) {

    const router = useRouter();
    const me = useLoggedUser();

    useEffect(() => {
        if (wait || me === undefined) return;
        if (me === null) router.replace("/login");
        else if (artistOnly && !me.isArtist) router.replace(`/u/${me.username}`);
        else if (me.username !== username) router.replace(`/u/${me.username}/${page}`);
    }, [wait, me, artistOnly, username, page, router]);

    return !wait && !!me && me.username === username && (!artistOnly || me.isArtist);
}

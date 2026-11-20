import { useEffect, useState } from "react";

import { API, ApiError } from "@/lib/api/endpoints";
import { type ArtistRes } from "@/lib/api/types";

/**
 * Hook that loads the artist profile of a user.
 *
 * @param username user whose artist profile is loaded.
 * @returns the artist profile, `null` if the user isn't an artist (or it couldn't be loaded),
 * `undefined` while loading.
 *
 * @example
 * const artist = useArtistProfile(username);
 */
export function useArtistProfile(username: string) {
    const [artist, setArtist] = useState<ArtistRes | null | undefined>();

    useEffect(() => {
        let current = true;
        setArtist(undefined);
        API.getArtist(username)
            .then(({ artist: loaded }) => { if (current) setArtist(loaded); })
            .catch((error) => {
                if (current) {
                    if (!(error instanceof ApiError && error.status === 404)) {
                        console.warn(`Couldn't load the artist profile of ${username}:`, error);
                    }
                    setArtist(null);
                }
            });
        return () => { current = false; };
    }, [username]);

    return artist;
}

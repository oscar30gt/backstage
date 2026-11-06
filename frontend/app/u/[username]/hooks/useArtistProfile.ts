import { useEffect, useState } from "react";
import { API, ApiError } from "../../../../lib/api/endpoints";
import type { ArtistRes } from "../../../../lib/api/types";

export function useArtistProfile(username: string) {
    const [artist, setArtist] = useState<ArtistRes | null | undefined>();

    useEffect(() => {
        let current = true;
        setArtist(undefined);
        API.getArtist(username)
            .then(({ artist: loaded }) => { if (current) setArtist(loaded); })
            .catch(error => {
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

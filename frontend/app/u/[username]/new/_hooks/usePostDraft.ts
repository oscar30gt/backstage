import { useEffect, useState } from "react";

import { API } from "@/lib/api/endpoints";
import { type PostRes } from "@/lib/api/types";
import { errorMessage } from "@/lib/errors";
import { ImageStorage } from "@/lib/supabase/images";
import { themeColor as readThemeColor, toHex } from "@/lib/themeColor";
import { toWebp } from "@/lib/webp";

import { datesOf, EMPTY_DETAILS, emptyDates, type PostDates, type PostDetails, toDateBody } from "../_utils/draft";

/** Ticket color until the picture's is read, or if it can't be. */
const DEFAULT_COLOR = "#e2e2e2";

/** Size the picture is uploaded at: square, as the tickets show it. Bigger ones are cropped to their center. */
const IMAGE_SIZE = { width: 1080, height: 1080 };

/**
 * Hook that keeps the post being written for every step of the form, and publishes it.
 *
 * @returns
 * - `details`, `dates`, `commentsEnabled` and their setters.
 * - `themeColor`: color of the ticket, read from the picture.
 * - `publish`: uploads the picture and creates the post, resolving to it (`null` if it failed, see `error`).
 * - `publishing`, `error`: how publishing goes.
 *
 * @example
 * const draft = usePostDraft();
 * const post = await draft.publish();
 */
export function usePostDraft() {
    const [details, setDetails] = useState<PostDetails>(EMPTY_DETAILS);
    const [dates, setDates] = useState<PostDates>(emptyDates);
    const [commentsEnabled, setCommentsEnabled] = useState(true);
    const [themeColor, setThemeColor] = useState(DEFAULT_COLOR);
    const [publishing, setPublishing] = useState(false);
    const [error, setError] = useState("");

    // A light color, the ticket's text is dark
    useEffect(() => {
        if (!details.imageUrl) return;
        let current = true;
        readThemeColor(details.imageUrl, { light: true })
            .then((color) => { if (current) setThemeColor(color ? toHex(color) : DEFAULT_COLOR); });
        return () => { current = false; };
    }, [details.imageUrl]);

    async function publish(): Promise<PostRes | null> {
        setPublishing(true);
        setError("");
        try {
            const picture = await (await fetch(details.imageUrl)).blob();
            const bannerUrl = await ImageStorage.upload(await toWebp(picture, IMAGE_SIZE));
            const { post } = await API.createPost({
                title: details.title.trim(),
                description: details.description.trim() || null,
                bannerUrl,
                themeColor,
                genre: details.genre,
                ageRating: details.ageRating === null ? null : Number(details.ageRating),
                commentsEnabled,
                dates: datesOf(dates).map(toDateBody),
                mentions: details.mentions,
            });
            return post;
        } catch (e) {
            setError(errorMessage(e));
            return null;
        } finally {
            setPublishing(false);
        }
    }

    return { details, setDetails, dates, setDates, commentsEnabled, setCommentsEnabled, themeColor, publish, publishing, error };
}

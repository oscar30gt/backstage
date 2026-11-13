"use client";

import { ArtistsField } from "@/components/forms";

import { MAX_MENTIONS } from "../../_utils/draft";

/**
 * Props for the `MentionsField` component.
 */
export interface MentionsFieldProps {

    /**
     * Username of the artist posting, who can't mention themselves.
     */
    me: string;

    /**
     * Usernames of the artists mentioned so far.
     */
    mentions: string[];

    /**
     * Called with the new list when one is added or removed.
     */
    onChange: (mentions: string[]) => void;
}

/**
 * Field to mention artists in a post, up to `MAX_MENTIONS` (see `ArtistsField`).
 *
 * @example
 * <MentionsField me={me.username} mentions={details.mentions} onChange={(mentions) => onChange({ mentions })} />
 */
export function MentionsField({ me, mentions, onChange }: MentionsFieldProps) {

    return <ArtistsField
        artists={mentions}
        onChange={onChange}
        placeholder="Mention artists"
        max={MAX_MENTIONS}
        exclude={[me]}
        listLabel="Mentioned artists"
    />;
}

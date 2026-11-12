"use client";

import "./mentionsField.css";

import { Cancel01Icon } from "@hugeicons/core-free-icons";

import { Combobox, FormError } from "@/components/forms";
import { Icon } from "@/components/icon";
import { Typography } from "@/components/typography";
import { useUserNames } from "@/hooks/useUserNames";

import { useArtistSearch } from "../../_hooks/useArtistSearch";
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
 * Field to mention artists in a post: a search by username or name (see `useArtistSearch`), and
 * the artists picked under it by name, each with a button to take it out.
 *
 * @example
 * <MentionsField me={me.username} mentions={details.mentions} onChange={(mentions) => onChange({ mentions })} />
 */
export function MentionsField({ me, mentions, onChange }: MentionsFieldProps) {

    const artists = useArtistSearch();
    const names = useUserNames(mentions);
    const full = mentions.length >= MAX_MENTIONS;
    const options = artists.usernames
        .filter((username) => username !== me && !mentions.includes(username))
        .map((username) => ({ value: username, label: `@${username}` }));

    return (
        <div className="mentions-field">
            <Combobox
                placeholder={full ? `Up to ${MAX_MENTIONS} artists` : "Mention artists"}
                disabled={full}
                options={options}
                value={null}
                onChange={(username) => onChange([...mentions, username])}
                onSearch={artists.search}
                loading={artists.searching}
                emptyText="No artists found"
            />
            <FormError message={artists.error} />
            {mentions.length > 0 && <ul className="mentions-list" aria-label="Mentioned artists">
                {mentions.map((username, index) => <li key={username} className="mentions-item">
                    <Typography variant="label">{names[index]}</Typography>
                    <button
                        type="button"
                        aria-label={`Remove ${names[index]}`}
                        onClick={() => onChange(mentions.filter((other) => other !== username))}
                    >
                        <Icon icon={Cancel01Icon} size="s" />
                    </button>
                </li>)}
            </ul>}
        </div>
    );
}

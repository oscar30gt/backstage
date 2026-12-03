"use client";

import "./artistsField.css";

import { Cancel01Icon } from "@hugeicons/core-free-icons";

import { Icon } from "@/components/icon";
import { Typography } from "@/components/typography";
import { useUserNames } from "@/contexts/user-cache-context";
import { useArtistSearch } from "@/hooks/useArtistSearch";

import { Combobox } from "../combobox/Combobox";
import { FormError } from "../form-error/FormError";

/**
 * Props for the `ArtistsField` component.
 */
export interface ArtistsFieldProps {

    /**
     * Usernames of the artists picked so far.
     */
    artists: string[];

    /**
     * Called with the new list when one is added or removed.
     */
    onChange: (artists: string[]) => void;

    /**
     * Hint inside the search, e.g. `"Mention artists"`.
     */
    placeholder: string;

    /**
     * Most artists that can be picked. The search is disabled once there are that many.
     */
    max?: number;

    /**
     * Usernames that can't be picked, e.g. the artist posting, who can't mention themselves.
     */
    exclude?: string[];

    /**
     * Name of the list of picked artists, for screen readers, e.g. `"Mentioned artists"`.
     */
    listLabel: string;
}

/**
 * Field to pick artists: a search by username or name (see `useArtistSearch`), and the artists
 * picked under it by name, each with a button to take it out.
 *
 * @example
 * <ArtistsField artists={filters.artists} onChange={(artists) => change({ artists })} placeholder="Search artists" listLabel="Artists" />
 */
export function ArtistsField({ artists, onChange, placeholder, max = Infinity, exclude = [], listLabel }: ArtistsFieldProps) {

    const search = useArtistSearch();
    const names = useUserNames(artists);
    const full = artists.length >= max;
    const options = search.usernames
        .filter((username) => !exclude.includes(username) && !artists.includes(username))
        .map((username) => ({ value: username, label: `@${username}` }));

    return (
        <div className="backstage-artists-field">
            <Combobox
                placeholder={full ? `Up to ${max} artists` : placeholder}
                disabled={full}
                options={options}
                value={null}
                onChange={(username) => onChange([...artists, username])}
                onSearch={search.search}
                loading={search.searching}
                emptyText="No artists found"
            />
            <FormError message={search.error} />
            {artists.length > 0 && <ul className="artists-field-list" aria-label={listLabel}>
                {artists.map((username, index) => <li key={username} className="artists-field-item">
                    <Typography variant="label">{names[index]}</Typography>
                    <button
                        type="button"
                        aria-label={`Remove ${names[index]}`}
                        onClick={() => onChange(artists.filter((other) => other !== username))}
                    >
                        <Icon icon={Cancel01Icon} size="s" />
                    </button>
                </li>)}
            </ul>}
        </div>
    );
}

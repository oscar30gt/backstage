'use client';

import { useParams } from "next/navigation";
import { Avatar } from "../../../components/avatar";
import { Header } from "../../../components/layout/header/header";
import { HeaderButton } from "../../../components/layout/header/headerButton";
import { useProfile } from "../../../hooks/useProfile";
import "./page.css";

/**
 * Public profile of a non-artist user, `/u/:username`. On your own profile the header
 * has a gear that leads to the settings (`/u/:username/settings`).
 *
 * Mobile first. Following and Liked Posts come in later phases.
 */
export default function ProfilePage() {
    const { username } = useParams<{ username: string }>();

    // undefined while loading, null when there's no such user
    const [profile] = useProfile(username);
    // The logged in user, to know whether this profile is theirs
    const [me] = useProfile();
    const isOwn = !!profile && !!me && me.username === profile.username;

    if (profile === undefined) return <main id="user-profile">
        <Header />
        <p className="status">Loading...</p>
    </main>;

    if (profile === null) return <main id="user-profile">
        <Header />
        <p className="status">User not found</p>
    </main>;

    return <main id="user-profile">
        <Header>
            {isOwn
                ? <HeaderButton icon="settings-02" label="Settings" href={`/u/${profile.username}/settings`} />
                : null /* Phase 3: the "..." menu of other users goes here */}
        </Header>

        <section className="identity">
            <Avatar user={profile} size="xlarge" />
            <h1>{profile.name}</h1>
            <p className="username">@{profile.username}</p>
        </section>

        {/* Phase 4: Following. Phase 5: Liked Posts */}
    </main>;
}
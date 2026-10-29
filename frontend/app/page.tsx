'use client';

import Link from "next/link";
import { Avatar } from "../components/avatar";
import { useProfile } from "../hooks/useProfile";
import { UserProfile } from "../lib/users";
import "./page.css";

/**
 * Avatar placed on top of the home page, which is a link to the user's profile,
 * or to the login page when not logged in.
 */
function HomeAvatar({ profile }: { profile: UserProfile | null | undefined; }) {

    // While loading it isn't a link yet, so nobody lands on login by mistake
    if (profile === undefined) return <Avatar user={null} />;

    // Not logged in
    if (profile === null) return <Link href="/login" aria-label="Log in">
        <Avatar user={null} />
    </Link>;

    // Logged in
    return <Link href={`/u/${profile.username}`} aria-label="My profile">
        <Avatar user={profile} />
    </Link>;
}

/**
 * Home page. For now it only shows the account's avatar.
 */
export default function Home() {
    const [profile] = useProfile();

    return <main id="home">
        <HomeAvatar profile={profile} />
    </main>;
}

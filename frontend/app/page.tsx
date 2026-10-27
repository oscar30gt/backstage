'use client';

import { useEffect, useState } from "react";
import { Avatar } from "../components/avatar";
import { Profiles, UserProfile } from "../lib/users";
import "./page.css";

/**
 * Home page. For now it only shows the account's avatar:
 * - Logged out: an empty circle that leads to the login page.
 * - Logged in: the user's picture (or initial), which leads to their profile, `/u/:username`.
 *
 * A session without a profile (someone who left halfway through signing up) is closed here:
 * logging in again takes them back to the profile screens.
 */
export default function Home() {
    // undefined while finding out, null when logged out
    const [profile, setProfile] = useState<UserProfile | null | undefined>(undefined);

    useEffect(() => {
        (async () => {
            try {
                // Session kept by Supabase: one call to /me, and logged out if it gives 404
                setProfile(await Profiles.current());
            } catch (e) {
                // Backend unreachable: show it as logged out
                console.warn("Couldn't check the account:", e);
                setProfile(null);
            }
        })();
    }, []);

    return <main id="home">
        {profile
            ? <Avatar name={profile.name} src={profile.avatar} href={`/u/${profile.username}`} />
            // While loading it isn't a link yet, so nobody lands on login by mistake
            : <Avatar href={profile === null ? "/login" : undefined} label="Log in" />}
    </main>;
}

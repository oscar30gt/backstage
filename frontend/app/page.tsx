'use client';

import { useEffect, useState } from "react";
import { Avatar } from "../components/avatar";
import { Button } from "../components/button";
import { authentication } from "../lib/authentication";
import { getAccountState } from "../lib/account";
import { UserProfile } from "../lib/users";
import "./page.css";

/**
 * Home page. For now it only shows the account:
 * - Logged out: an empty avatar that leads to the login page.
 * - Logged in: the user's avatar (picture, or initial if there's none) and a button to log out.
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
                // No session: no request. With one: a single call to /api/users/me
                const state = await getAccountState();
                if (state.status === "incomplete") await authentication.logOut();
                setProfile(state.status === "complete" ? state.profile : null);
            } catch (e) {
                // Backend unreachable: show it as logged out
                console.warn("Couldn't check the account:", e);
                setProfile(null);
            }
        })();
    }, []);

    async function logOut() {
        await authentication.logOut();
        setProfile(null);
    }

    if (profile) {
        return <main id="home">
            {/* Logged in: clicking the avatar does nothing for now */}
            <Avatar name={profile.name} src={profile.avatar} />
            <Button label="Log out" style="secondary" size="medium" onClick={logOut} />
        </main>;
    }

    return <main id="home">
        {/* While loading it isn't a link yet, so nobody lands on login by mistake */}
        <Avatar href={profile === null ? "/login" : undefined} label="Log in" />
    </main>;
}

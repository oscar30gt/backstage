'use client';

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Avatar } from "../../../components/avatar";
import { Button } from "../../../components/button";
import { FormError } from "../../../components/forms/formError";
import { Authentication, AuthUser, Profiles, UserProfile } from "../../../lib/users";
import { errorMessage } from "../../login/flow";
import { AvatarForm } from "./components/avatarForm";
import { CredentialsForm } from "./components/credentialsForm";
import { DeleteAccountButton } from "./components/deleteAccountButton";
import { LoginOptions } from "./components/loginOptions";
import "./page.css";

/**
 * Profile of a user, `/u/:username`. On your own profile it also shows the account settings:
 * log out, change or remove the picture, change email and password, add Google or
 * Spotify as login options, and delete the account.
 *
 * Temporary, unstyled page: these settings will move elsewhere.
 */
export default function ProfilePage() {
    const { username } = useParams<{ username: string }>();
    const router = useRouter();

    // undefined while loading, null when there's no such user
    const [profile, setProfile] = useState<UserProfile | null | undefined>(undefined);
    // The logged in account, only when this is their own profile
    const [own, setOwn] = useState<AuthUser | null>(null);
    const [error, setError] = useState("");

    // Only once per page load, even if React runs the effect twice (Strict Mode)
    const started = useRef(false);

    useEffect(() => {
        if (started.current) return;
        started.current = true;

        (async () => {
            // Coming back from linking Google or Spotify, or from an email change link
            try {
                await Authentication.finishExternalLogIn();
            } catch (e) {
                setError(errorMessage(e));
            }

            try {
                // Session kept by Supabase: /me, logged out if it gives 404.
                // Own profile: that's all it takes. Someone else's: their public profile too
                const mine = await Profiles.current();
                if (mine?.username === username) {
                    setOwn(await Authentication.getCurrentUser());
                    setProfile(mine);
                    return;
                }
                setProfile(await Profiles.get(username));
            } catch (e) {
                setError(errorMessage(e));
                setProfile(null);
            }
        })();
        // No dependencies: it runs once, on load
    }, []);

    async function logOut() {
        await Authentication.logOut();
        router.push("/");
    }

    if (profile === undefined) return <main id="user-profile"><p>Loading...</p></main>;

    if (!profile) {
        return <main id="user-profile">
            <p>User not found</p>
            <FormError message={error} />
        </main>;
    }

    return <main id="user-profile">
        <Avatar name={profile.name} src={profile.avatar} />
        <h1>{profile.name}</h1>
        <p>@{profile.username}</p>
        <FormError message={error} />

        {own && <>
            <Button label="Log out" style="secondary" size="medium" onClick={logOut} />

            <h2>Profile picture</h2>
            <AvatarForm avatar={profile.avatar} onSaved={setProfile} />

            <h2>Email and password</h2>
            <CredentialsForm email={own.email} />

            <h2>Login options</h2>
            <LoginOptions providers={own.providers} />

            <h2>Delete account</h2>
            <DeleteAccountButton />
        </>}
    </main>;
}

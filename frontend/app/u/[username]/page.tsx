'use client';

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Avatar } from "../../../components/avatar";
import { Button } from "../../../components/button";
import { FormError } from "../../../components/forms/formError";
import { useProfile } from "../../../hooks/useProfile";
import { Authentication, AuthUser } from "../../../lib/users";
import { errorMessage } from "../../login/flow";
import { AvatarForm } from "./components/avatarForm";
import { CredentialsForm } from "./components/credentialsForm";
import { DeleteAccountButton } from "./components/deleteAccountButton";
import { ArtistRequest } from "./components/artistRequest";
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
    const [profile, updateProfile] = useProfile(username);
    // The logged in user's profile, to know whether this one is theirs
    const [me] = useProfile();
    // The logged in account, only when this is their own profile
    const [own, setOwn] = useState<AuthUser | null>(null);
    const [artistRequest, setArtistRequest] = useState(me?.artistRequest ?? profile?.artistRequest);
    const [error, setError] = useState("");

    // Coming back from linking Google or Spotify, or from an email change link.
    // Only once per page load, even if React runs the effect twice (Strict Mode)
    const [finished, setFinished] = useState(false);
    const started = useRef(false);
    useEffect(() => {
        if (started.current) return;
        started.current = true;

        Authentication.finishExternalLogIn()
            .catch((e) => setError(errorMessage(e)))
            .finally(() => setFinished(true));
    }, []);

    // Read once finished, so it already includes a just linked login option
    const isOwn = finished && !!me && me.username === username;
    useEffect(() => {
        if (!isOwn) return;
        let current = true;
        Authentication.getCurrentUser().then((user) => { if (current) setOwn(user); });
        return () => { current = false; };
    }, [isOwn]);

    useEffect(() => {
        setArtistRequest(me?.artistRequest ?? profile?.artistRequest);
    }, [me?.artistRequest, profile?.artistRequest]);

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
        <Avatar user={profile} size="large" />
        <h1>{profile.name}</h1>
        <p>@{profile.username}</p>
        <FormError message={error} />

        {isOwn && own && <>
            <Button label="Log out" style="secondary" size="medium" onClick={logOut} />

            <ArtistRequest
                state={artistRequest}
                onRequested={(updated) => setArtistRequest(updated.artistRequest)}
            />

            <h2>Profile picture</h2>
            <AvatarForm avatar={profile.avatar} onSave={(avatar) => updateProfile((prev) => ({ ...prev, avatar }))} />

            <h2>Email and password</h2>
            <CredentialsForm email={own.email} />

            <h2>Login options</h2>
            <LoginOptions providers={own.providers} />

            <h2>Delete account</h2>
            <DeleteAccountButton />
        </>}
    </main>;
}

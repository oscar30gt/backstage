'use client';

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Avatar } from "../../../components/avatar";
import { Button } from "../../../components/button";
import { FormError } from "../../../components/forms/formError";
import { useProfile } from "../../../hooks/useProfile";
import { useScrollTint } from "../../../hooks/useScrollTint";
import { Authentication, AuthUser } from "../../../lib/users";
import { errorMessage } from "../../login/flow";
import { ArtistRequest } from "./components/artistRequest";
import { AvatarForm } from "./components/avatarForm";
import { CredentialsForm } from "./components/credentialsForm";
import { DeleteAccountButton } from "./components/deleteAccountButton";
import { LoginOptions } from "./components/loginOptions";
import "./page.css";
import { Header } from "../../../components/layout/header/header";
import { HeaderButton } from "../../../components/layout/header/headerButton";
import { HeaderMenu } from "../../../components/layout/header/headerMenu";
import { HeaderToggle } from "../../../components/layout/header/headerToggle";
import { Menu } from "../../../components/menu/menu";

/**
 * Profile of a user, `/u/:username`. On your own profile it also shows the account settings:
 * log out, ask to be an artist, change or remove the picture, change email and password,
 * add Google or Spotify as login options, and delete the account.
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
    const [error, setError] = useState("");
    // TEST: header buttons example, remove when the real header actions are in
    const [starred, setStarred] = useState(false);

    // Background in the avatar's color, darkening as the page scrolls
    useScrollTint(profile?.avatarUrl);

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
        {/* TEST: header buttons example, remove when the real header actions are in */}
        <Header>
            <HeaderToggle icon="star" pressedFilled label="Favorite" accent="#f9da60"
                pressed={starred} onToggle={setStarred} />
            {/* <HeaderButton icon="add-01" label="New post" onClick={() => console.log("New post")} /> */}
            <HeaderMenu label="More options">
                <Menu.Item icon="sent" onSelect={() => console.log("Share Profile")}>Share Profile</Menu.Item>
                <Menu.Item icon="user-warning-01" onSelect={() => console.log("Report User")}>Report User</Menu.Item>
                <Menu.Item icon="unavailable" onSelect={() => console.log("Block")}>Block @{profile.username}</Menu.Item>
            </HeaderMenu>
            {/* <HeaderButton icon="settings-02" label="New post" onClick={() => console.log("New post")} /> */}
        </Header>
        <Avatar user={profile} size="large" />
        <h1>{profile.name}</h1>
        <p>@{profile.username}</p>
        <FormError message={error} />

        {isOwn && own && <>
            <Button label="Log out" style="secondary" size="medium" onClick={logOut} />

            <ArtistRequest />

            <h2>Profile picture</h2>
            <AvatarForm avatarUrl={profile.avatarUrl} onSave={(avatarUrl) => updateProfile((prev) => ({ ...prev, avatarUrl }))} />

            <h2>Email and password</h2>
            <CredentialsForm email={own.email} />

            <h2>Login options</h2>
            <LoginOptions providers={own.providers} />

            <h2>Delete account</h2>
            <DeleteAccountButton />
        </>}

        {/* For scroll testing */}
        <div style={{ height: "100rem" }} />
    </main>;
}

import "./accountSettings.css";

import { AccessIcon, Link01Icon } from "@hugeicons/core-free-icons";
import { useRouter } from "next/navigation";
import { type SubmitEvent, useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/buttons";
import { ImagePicker, Textfield } from "@/components/forms";
import { NavigationLink } from "@/components/navigation";
import { Notification } from "@/components/notification";
import { Skeleton } from "@/components/skeleton";
import { Typography } from "@/components/typography";
import { useLoggedUserAvatar, useLoggedUserDisplayName } from "@/contexts/session-context";
import { Account } from "@/lib/account";
import { API } from "@/lib/api/endpoints";
import { type ArtistRequestRes as Request } from "@/lib/api/types";

import { useAuthUser } from "../../_hooks/useAuthUser";

// ---- Name ----

/** Longest name the backend accepts. */
const MAX_NAME_LENGTH = 60;

/**
 * Props for the `NameForm` component.
 */
interface NameFormProps {

    /**
     * Current name of the logged in user.
     */
    name: string;

    /**
     * Saves the new name. The form waits for it, and goes back to the current name if it throws.
     */
    onSave: (name: string) => Promise<unknown>;
}

/**
 * Changes the display name of the logged in user. It's saved when leaving the field or
 * pressing Enter, only if it changed. An empty name, or one that couldn't be saved, goes back
 * to the current one. It can't be longer than the backend accepts.
 */
function NameForm({ name, onSave }: NameFormProps) {

    const [value, setValue] = useState(name);
    const [saving, setSaving] = useState(false);

    async function save() {
        const next = value.trim();
        if (saving) return;
        if (!next || next === name) return setValue(name);

        setSaving(true);
        try {
            await onSave(next);
            setValue(next);
        } catch {
            setValue(name);
        } finally {
            setSaving(false);
        }
    }

    // Enter leaves the field, and leaving it saves: so it's only saved once
    function submit(e: SubmitEvent) {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
    }

    return (
        <form onSubmit={submit} onBlur={save}>
            <Textfield
                placeholder="Your full name"
                label=""
                value={value}
                onChange={(text) => setValue(text.slice(0, MAX_NAME_LENGTH))}
                disabled={saving}
            />
        </form>
    );
}

// ---- Profile picture ----

/**
 * Props for the `AvatarForm` component.
 */
interface AvatarFormProps {

    /**
     * Current picture of the logged in user, `null` if none.
     */
    avatarUrl: string | null;

    /**
     * Saves a new picture (a URL, possibly local), or removes it with `null`. The form waits
     * for it, and shows the current picture again if it throws. See `useLoggedUserAvatar`.
     */
    onSave: (avatarUrl: string | null) => Promise<unknown>;
}

/**
 * Changes the picture of the logged in account: picking one saves it right away (and deletes
 * the old one), the picker's remove button leaves it without picture. Without one it says "None".
 * If saving fails, the current picture shows again.
 */
function AvatarForm({ avatarUrl, onSave }: AvatarFormProps) {

    // Picked picture shown while it's being saved, so the change is visible straight away
    const [pending, setPending] = useState<string | null>(null);
    const [removing, setRemoving] = useState(false);
    const busy = !!pending || removing;

    async function save(picture: string | null) {
        try {
            await onSave(picture);
        } catch {
            // The current picture shows again
        } finally {
            setPending(null);
            setRemoving(false);
        }
    }

    function pick(url: string) {
        setPending(url);
        save(url);
    }

    function remove() {
        setRemoving(true);
        save(null);
    }

    return (
        <form>
            <ImagePicker
                label={pending ? "Saving..." : removing ? "Removing..." : avatarUrl ? "Change picture" : "None"}
                value={pending ?? avatarUrl}
                onPick={pick}
                onClear={remove}
                busy={busy}
                round
            />
        </form>
    );
}

// ---- Artist request ----

/** What the button does in each state of the request. Already an artist: nothing, it's disabled. */
const BUTTON_LABELS: Record<NonNullable<Request["status"]> | "none", string> = {
    none: "Request Artist Profile",
    pending: "Cancel Request",
    rejected: "Delete Request",
    accepted: "Request Accepted",
};

/** Short status shown next to the button. None without a request or once accepted. Its color is in the CSS. */
const STATUS_TEXTS: Partial<Record<NonNullable<Request["status"]>, string>> = {
    pending: "Pending approval",
    rejected: "Rejected",
};

/**
 * Artist request of the logged user, for their own profile: ask admins for an artist profile,
 * cancel a pending request, or delete a rejected one to ask again. Already an artist, the
 * button stays disabled.
 *
 * Changes show right away, without waiting for the backend. They're sent one after another,
 * and if one fails the request is read again, to show the real state. If it can't be read,
 * the button stays disabled.
 */
function ArtistRequest() {

    // undefined while loading
    const [status, setStatus] = useState<Request["status"]>();

    // Changes not answered yet: each one waits for the one before
    const queue = useRef(Promise.resolve());
    // Answers that arrive once the page is closed are ignored
    const mounted = useRef(true);

    const load = useCallback(() => API.getMyArtistRequest()
        .then(({ artistRequest }) => { if (mounted.current) setStatus(artistRequest.status); })
        .catch(() => { }), []);

    useEffect(() => {
        mounted.current = true;
        load();
        return () => { mounted.current = false; };
    }, [load]);

    /** Asks for a profile without a request, removes the request otherwise. */
    function change() {
        if (status === undefined || status === "accepted") return;
        const send = status === null ? () => API.askToBeArtist() : () => API.deleteMyArtistRequest();

        setStatus(status === null ? "pending" : null);
        queue.current = queue.current.then(send).catch(() => { if (mounted.current) return load(); });
    }

    const statusText = status ? STATUS_TEXTS[status] : undefined;

    return (
        <>
            <div className="account-artist-request" data-status={status ?? undefined}>
                <Button
                    label={BUTTON_LABELS[status ?? "none"]}
                    variant="secondary"
                    size="small"
                    disabled={status === undefined || status === "accepted"}
                    onClick={change}
                />
                {statusText && <Typography variant="caption">{statusText}</Typography>}
            </div>
            <Typography variant="caption">
                Artists can post concert announcements. Once we accept your submission, your profile will show an artist badge and people will be able to start following you.
            </Typography>
        </>
    );
}

// ---- Delete account ----

/**
 * Deletes the logged in account, once confirmed in a modal, and goes to the home page. If it
 * fails, the button can be pressed again.
 */
function DeleteAccountButton() {

    const router = useRouter();
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);

    async function deleteAccount() {
        setDeleting(true);
        try {
            await Account.delete();
            router.push("/");
        } catch {
            setDeleting(false);
        }
    }

    return (
        <>
            {confirming && <Notification
                label="Delete your account? This can't be undone."
                destructive
                modal
                buttons={[
                    { label: "Cancel", variant: "secondary" },
                    { label: "Delete", onClick: deleteAccount },
                ]}
                onClose={() => setConfirming(false)}
            />}
            <Button
                label={deleting ? "Deleting account..." : "Delete Account"}
                variant="primary"
                size="small"
                destructive
                disabled={deleting}
                onClick={() => setConfirming(true)}
            />
        </>
    );
}

// ---- Profile ----

/**
 * Name and picture of the logged in user, and the email it's logged in with. While the account
 * and the session load, skeletons take their place.
 */
function ProfileSection() {

    // Already loaded when coming from another page
    const [name, setName] = useLoggedUserDisplayName();
    const [avatarUrl, setAvatar] = useLoggedUserAvatar();
    const user = useAuthUser();

    if (name === undefined || avatarUrl === undefined || user === undefined) return <section aria-busy="true" aria-label="Loading profile">
        <Typography variant="subtitle" as="h2">Profile</Typography>
        <Skeleton text="caption" width="12rem" />
        <Skeleton textfield />
        <div className="account-avatar-skeleton">
            <Skeleton radius="full" className="account-avatar-skeleton-picture" />
            <Skeleton text="body" width="7.5rem" />
        </div>
    </section>;

    return (
        <section>
            <Typography variant="subtitle" as="h2">Profile</Typography>
            {user?.email && <Typography variant="caption">{`Logged in as ${user.email}`}</Typography>}
            <NameForm name={name} onSave={setName} />
            <AvatarForm avatarUrl={avatarUrl} onSave={setAvatar} />
        </section>
    );
}

// ---- Account settings ----

/**
 * Account section of the settings: name, profile picture, password, linked accounts, artist
 * request and deleting the account. The password and the linked accounts open their own pages.
 * Only the profile and the artist request wait for their data, the rest shows straight away.
 */
export function AccountSettings() {

    return (
        <div className="settings-page account-settings">
            <ProfileSection />

            <div className="settings-list">
                <NavigationLink to="set-password" icon={AccessIcon}>Password</NavigationLink>
                <NavigationLink to="linked-accounts" icon={Link01Icon}>Linked Accounts</NavigationLink>
            </div>

            <section>
                <ArtistRequest />
            </section>

            <section>
                <Typography variant="subtitle" className="account-danger-title">Danger Zone</Typography>
                <DeleteAccountButton />
            </section>
        </div>
    );
}

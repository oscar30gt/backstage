import { SupabaseClient } from "@supabase/supabase-js";
import { ImageError, Images } from "../images";
import { loadSession, withClient } from "../supabase";
import { AuthenticationError } from "./authentication";

/**
 * New random UUID (v4), used as file name. `crypto.randomUUID` only exists on HTTPS and
 * localhost, so this also works when testing from a phone on the local network.
 */
function randomUUID(): string {
    if (crypto.randomUUID) return crypto.randomUUID();

    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4
    bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Folder of the logged user in the bucket: their auth id. */
async function ownFolder(client: SupabaseClient): Promise<string> {
    const session = await loadSession(client);
    if (!session) throw new AuthenticationError("You're not logged in");
    return session.user.id;
}

/** File behind a local URL (see `Avatars.isLocal`). */
async function readLocal(url: string): Promise<Blob> {
    try {
        return await (await fetch(url)).blob();
    } catch {
        // Freed, e.g. replaced by a later pick
        throw new ImageError("The picture is no longer available, pick it again");
    }
}

/**
 * Storage doesn't fail when a policy blocks it: listing returns nothing and deleting deletes
 * nothing. This explains it, so a missing policy doesn't go unnoticed.
 */
const MISSING_POLICIES = `the "avatars" bucket needs SELECT and DELETE policies for the owner's folder`;

/** Throws Storage's error, if any, with a message that can be shown to the user. */
function check(error: { message: string } | null, action: string) {
    if (error) throw new Error(`The picture couldn't be ${action}: ${error.message}`);
}

/**
 * Profile pictures stored in Supabase Storage. They live in the public `avatars` bucket, with a
 * folder per user named after their auth id: `avatars/<auth id>/<random UUID>.webp`.
 * Only the owner can write in their folder, anyone can read (see the bucket's policies).
 *
 * These only handle the files. To change the picture of a profile, use `Profiles.setAvatar`
 * and `Profiles.removeAvatar`, which also save it and delete the old one.
 * Static only: it keeps no state.
 *
 * Browser only.
 */
export class Avatars {

    /** Bucket holding every user's pictures. */
    static readonly BUCKET = "avatars";

    private constructor() { }

    /**
     * Whether the URL points to a file in this browser (`blob:` from `ImagePicker`, or `data:`),
     * which must be uploaded before saving it in a profile.
     */
    static isLocal(url: string): boolean {
        return url.startsWith("blob:") || url.startsWith("data:");
    }

    /**
     * Makes a picture URL ready to save in a profile: a local one (see `isLocal`) is uploaded and
     * its Supabase URL returned. Any other URL (e.g. a Google picture) is returned as it is.
     * @throws see `upload`.
     */
    static async ensureUploaded(url: string): Promise<string> {
        return Avatars.isLocal(url) ? Avatars.upload(url) : url;
    }

    /**
     * Uploads a picture of the logged user, given as a file or a local URL, converted to a
     * 300×300 WebP first (see `Images.toSquareWebp`).
     * Each upload gets a new name, so its URL never shows an old cached picture.
     * @returns the public URL of the picture, to save in the profile.
     * @throws {ImageError} if the file isn't a picture.
     * @throws {AuthenticationError} if nobody is logged in.
     * @throws {Error} if Storage rejects the upload (e.g. the bucket or its policies are missing).
     */
    static async upload(picture: Blob | string): Promise<string> {
        const file = typeof picture === "string" ? await readLocal(picture) : picture;
        const webp = await Images.toSquareWebp(file);
        return withClient(async (client) => {
            const path = `${await ownFolder(client)}/${randomUUID()}.webp`;
            const storage = client.storage.from(Avatars.BUCKET);
            const { error } = await storage.upload(path, webp, {
                contentType: "image/webp",
                // A name is never reused, so browsers can keep it for a year
                cacheControl: "31536000",
            });
            check(error, "uploaded");
            return storage.getPublicUrl(path).data.publicUrl;
        });
    }

    /**
     * Path inside the bucket of one of its pictures, e.g. `<auth id>/<UUID>.webp`.
     * @returns the path, or `null` if the URL isn't from the bucket (e.g. a Google picture).
     */
    static pathOf(url: string): string | null {
        try {
            const { origin, pathname } = new URL(url);
            if (origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin) return null;
            const prefix = `/storage/v1/object/public/${Avatars.BUCKET}/`;
            return pathname.startsWith(prefix) ? decodeURIComponent(pathname.slice(prefix.length)) : null;
        } catch {
            return null;
        }
    }

    /**
     * Deletes a picture of the logged user. URLs from elsewhere (Google, Spotify...) are ignored.
     * @throws {AuthenticationError} if nobody is logged in.
     * @throws {Error} if Storage rejects it.
     */
    static async remove(url: string): Promise<void> {
        const path = Avatars.pathOf(url);
        if (!path) return;
        await withClient(async (client) => {
            const folder = await ownFolder(client);
            // Others' pictures are protected by the policies anyway, this just skips the request
            if (!path.startsWith(`${folder}/`)) return;
            const { data, error } = await client.storage.from(Avatars.BUCKET).remove([path]);
            check(error, "deleted");
            if (data.length === 0) throw new Error(`The picture couldn't be deleted: ${MISSING_POLICIES}`);
        });
    }

    /**
     * Deletes every picture in the logged user's folder except `keep`: the old ones, and any
     * left behind by uploads that weren't saved in the end. Without `keep`, deletes them all.
     * @throws {AuthenticationError} if nobody is logged in.
     * @throws {Error} if Storage rejects it.
     */
    static async removeAllExcept(keep: string | null = null): Promise<void> {
        const keepPath = keep && Avatars.pathOf(keep);
        await withClient(async (client) => {
            const folder = await ownFolder(client);
            const storage = client.storage.from(Avatars.BUCKET);
            // A folder holds one picture, maybe a few leftovers: one page is plenty
            const { data: files, error } = await storage.list(folder, { limit: 100 });
            check(error, "deleted");

            const paths = files.map((file) => `${folder}/${file.name}`);
            // The picture to keep was just uploaded here: not seeing it means listing is blocked
            if (keepPath?.startsWith(`${folder}/`) && !paths.includes(keepPath)) {
                throw new Error(`Old pictures couldn't be listed: ${MISSING_POLICIES}`);
            }

            const old = paths.filter((path) => path !== keepPath);
            if (old.length === 0) return;
            const removed = await storage.remove(old);
            check(removed.error, "deleted");
            if (removed.data.length < old.length) {
                throw new Error(`${old.length - removed.data.length} of ${old.length} old pictures couldn't be deleted: ${MISSING_POLICIES}`);
            }
        });
    }
}

// Pictures stored in Supabase Storage: profile pictures, post banners...

import type { Webp } from "../webp";
import { AuthenticationError } from "./authentication";
import { Supabase } from "./client";

// ---- Helpers ----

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
async function ownFolder(): Promise<string> {
    const session = await Supabase.loadSession();
    if (!session) throw new AuthenticationError("You're not logged in");
    return session.user.id;
}

/**
 * Storage doesn't fail when a policy blocks deleting: it just deletes nothing. This explains it,
 * so a missing policy doesn't go unnoticed.
 */
const MISSING_POLICY = `the "images" bucket needs a DELETE policy for the owner's folder (see database/src/storage.sql)`;

/** Most files a listing returns at once. */
const LIST_LIMIT = 1000;

/** Throws Storage's error, if any, with a message that can be shown to the user. */
function check(error: { message: string } | null, action: string) {
    if (error) throw new Error(`The picture couldn't be ${action}: ${error.message}`);
}

// ---- Image storage ----

/**
 * Pictures stored in the public `images` bucket of Supabase Storage, for anything the app shows:
 * profile pictures, post banners... Each user has a folder named after their auth id, holding
 * their pictures: `images/<auth id>/<random UUID>.webp`. Anyone can see and list them, and only
 * the owner can add, change or delete them (see `database/src/storage.sql`).
 *
 * It only stores files: converting them (see `toWebp`) and saving their URL where
 * they're used (e.g. `Account.setAvatar`) is done outside.
 * Static only: it keeps no state.
 *
 * Browser only.
 */
export class ImageStorage {

    /** Bucket holding every user's pictures. */
    static readonly BUCKET = "images";

    private constructor() { }

    /**
     * Uploads a picture to the logged user's folder. Each upload gets a new name, so its URL
     * never shows an old cached picture.
     * @returns the public URL of the picture.
     * @throws {AuthenticationError} if nobody is logged in.
     * @throws {Error} if Storage rejects the upload (e.g. the bucket or its policies are missing).
     */
    static async upload(image: Webp): Promise<string> {
        const path = `${await ownFolder()}/${randomUUID()}.webp`;
        const storage = Supabase.client.storage.from(ImageStorage.BUCKET);
        const { error } = await storage.upload(path, image, {
            contentType: "image/webp",
            // A name is never reused, so browsers can keep it for a year
            cacheControl: "31536000",
        });
        check(error, "uploaded");
        return storage.getPublicUrl(path).data.publicUrl;
    }

    /**
     * Deletes a picture of the logged user. URLs from elsewhere (Google, Spotify, another user's
     * folder...) are ignored.
     * @throws {AuthenticationError} if nobody is logged in.
     * @throws {Error} if Storage rejects it.
     */
    static async remove(url: string): Promise<void> {
        const path = ImageStorage.pathOf(url);
        if (!path) return;
        // Others' pictures are protected by the policies anyway, this just skips the request
        if (!path.startsWith(`${await ownFolder()}/`)) return;

        const { data, error } = await Supabase.client.storage.from(ImageStorage.BUCKET).remove([path]);
        check(error, "deleted");
        if (data.length === 0) throw new Error(`The picture couldn't be deleted: ${MISSING_POLICY}`);
    }

    /**
     * Deletes every picture of the logged user, e.g. once their account is deleted.
     * @throws {AuthenticationError} if nobody is logged in.
     * @throws {Error} if Storage rejects it.
     */
    static async removeAll(): Promise<void> {
        const folder = await ownFolder();
        const storage = Supabase.client.storage.from(ImageStorage.BUCKET);

        // Deleting a page moves the rest up, so the first one is listed until it comes back empty
        for (;;) {
            const { data: files, error } = await storage.list(folder, { limit: LIST_LIMIT });
            check(error, "deleted");
            if (files.length === 0) return;

            const paths = files.map((file) => `${folder}/${file.name}`);
            const removed = await storage.remove(paths);
            check(removed.error, "deleted");
            // Nothing deleted would list the same page forever
            if (removed.data.length < paths.length) {
                throw new Error(`${paths.length - removed.data.length} of ${paths.length} pictures couldn't be deleted: ${MISSING_POLICY}`);
            }
        }
    }

    /**
     * Path inside the bucket of one of its pictures, e.g. `<auth id>/<UUID>.webp`.
     * @returns the path, or `null` if the URL isn't from the bucket (e.g. a Google picture).
     */
    private static pathOf(url: string): string | null {
        try {
            const { origin, pathname } = new URL(url);
            if (origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin) return null;
            const prefix = `/storage/v1/object/public/${ImageStorage.BUCKET}/`;
            return pathname.startsWith(prefix) ? decodeURIComponent(pathname.slice(prefix.length)) : null;
        } catch {
            return null;
        }
    }
}

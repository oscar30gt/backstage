import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Unique Supabase client for the process.
 * Created when first needed via `client`, so this module can be loaded without the key (e.g. by the tests)
 */
let currentClient: SupabaseClient | null = null;

/**
 * Accesses or creates a new Supabase client (unique per process).
 */
function client(): SupabaseClient {
    currentClient ??= createClient(
        process.env.SUPABASE_URL ?? "",
        process.env.SUPABASE_SECRET_KEY ?? "",
        { auth: { persistSession: false, autoRefreshToken: false } }
    );
    return currentClient;
}


// -------- Supabase Auth System ---------------------------------------------------------


/**
 * Finds the Supabase Auth account a token belongs to.
 * @returns the auth id of the account, or null if the token is invalid or expired
 * @throws if Supabase Auth could not be reached
 */
export async function getSupabaseUser(token: string): Promise<string | null> {
    const { data, error } = await client().auth.getUser(token);
    if (error) {
        if (error.status && error.status < 500) return null;
        throw error;
    }
    return data.user?.id ?? null;
}

/**
 * Deletes a Supabase Auth account. It must own no Storage objects (see `deleteSupabaseFolder`).
 * @param id the auth id of the account
 * @throws if the account could not be deleted
 */
export async function deleteSupabaseUser(id: string): Promise<void> {
    const { error } = await client().auth.admin.deleteUser(id);
    if (error) throw error;
}


// -------- Supabase Storage -------------------------------------------------------------


/** Bucket holding every user's pictures, in a folder named after its auth id (see database/src/storage.sql) */
const IMAGES_BUCKET = "images";

/** Most files a listing returns at once */
const LIST_LIMIT = 1000;

/**
 * Deletes every picture of a Supabase Auth account: its folder in the images bucket.
 * @param authId the auth id of the account, which names its folder
 * @throws if Storage could not be reached, or did not delete every picture
 */
export async function deleteSupabaseFolder(authId: string): Promise<void> {
    const storage = client().storage.from(IMAGES_BUCKET);

    // Deleting a page moves the rest up, so the first one is listed until it comes back empty
    for (;;) {
        const { data: files, error } = await storage.list(authId, { limit: LIST_LIMIT });
        if (error) throw error;
        if (files.length === 0) return;

        const paths = files.map(file => `${authId}/${file.name}`);
        const removed = await storage.remove(paths);
        if (removed.error) throw removed.error;
        // Nothing deleted would list the same page forever
        if (removed.data.length < paths.length) {
            throw new Error(`${paths.length - removed.data.length} of ${paths.length} pictures of ${authId} were not deleted`);
        }
    }
}

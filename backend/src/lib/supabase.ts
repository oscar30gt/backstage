import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Unique Supabase client for the process.
 * Created when first needed via {@link client}, so this module can be loaded without the key (e.g. by the tests)
 */
let currentClient: SupabaseClient | null = null;

/**
 * Accesses or creates a new Supabase client (unique per process).
 */
function client(): SupabaseClient {
    currentClient ??= createClient(
        process.env.SUPABASE_URL ?? "",
        process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
        { auth: { persistSession: false, autoRefreshToken: false } }
    );
    return currentClient;
}

// ------- Supabase Auth System ---------------------------------------------------------

/**
 * Finds the Supabase Auth user a token belongs to.
 * @returns the user, or null if the token is invalid or expired
 * @throws if Supabase Auth could not be reached
 */
export async function getSupabaseUser(token: string): Promise<string | null> {
    const { data, error } = await client().auth.getUser(token);
    if (error) {
        if (error.status && error.status < 500) return null;
        throw error;
    }

    if (!data.user) return null;

    return data.user.id;
}

/**
 * Deletes a Supabase Auth account.
 * @param id the auth id of the account
 * @throws if the account could not be deleted
 */
export async function deleteSupabaseUser(id: string): Promise<void> {
    const { error } = await client().auth.admin.deleteUser(id);
    if (error) throw error;
}

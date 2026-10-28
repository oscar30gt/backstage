import { createClient as createSupabaseClient, SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase helpers shared by the modules that talk to it (`Authentication`, `Avatars`).
 * Pages never import this: they use those modules instead.
 *
 * Browser only.
 */

/**
 * Creates a Supabase client for a single operation. Nothing is kept alive between operations:
 * the session lives in the browser's storage, so every client picks it up from there.
 */
export function createClient(): SupabaseClient {
    return createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            auth: {
                persistSession: true,
                // No background timer: getSession() refreshes an expired token when asked for it
                autoRefreshToken: false,
                // Coming back from a provider or link is handled once, by finishExternalLogIn(),
                // instead of by every client that happens to be created on that page
                detectSessionInUrl: false,
                flowType: "pkce",
            },
        },
    );
}

/** Runs `task` with a fresh client and closes it afterwards, even if the task fails. */
export async function withClient<T>(task: (client: SupabaseClient) => Promise<T>): Promise<T> {
    const client = createClient();
    try {
        return await task(client);
    } finally {
        // Stops its listeners, timers and cross-tab channel
        await client.auth.dispose();
    }
}

/**
 * Current session, or `null` if there is none. A stored session that can no longer be used
 * (e.g. its refresh token expired or was revoked) is cleared and counts as logged out,
 * instead of failing every request that needs it.
 */
export async function loadSession(client: SupabaseClient) {
    const { data, error } = await client.auth.getSession();
    if (!error) return data.session;

    console.warn("Discarding a session that can't be used:", error.message);
    await client.auth.signOut({ scope: "local" });
    return null;
}

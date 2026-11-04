// Internal to `lib/supabase`: only `authentication.ts` and `images.ts` use the client.

import { createClient, Session, SupabaseClient } from "@supabase/supabase-js";

/**
 * The app's only Supabase client, shared by the modules next to it (`Authentication`, `ImageStorage`).
 * Pages never import this: they use those modules instead.
 * Static only: the client is created the first time it's needed, and that one is used for the
 * rest of the page's life, since several clients on the same storage would compete for the session.
 *
 * Browser only.
 */
export class Supabase {

    /** The client, once created. */
    private static instance: SupabaseClient | null = null;

    private constructor() { }

    /** The shared client. The session lives in the browser's storage, where it picks it up from. */
    static get client(): SupabaseClient {
        Supabase.instance ??= createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL,
            process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
            {
                auth: {
                    persistSession: true,
                    // No background timer: getSession() refreshes an expired token when asked for it
                    autoRefreshToken: false,
                    // Coming back from a provider or link is handled once, by finishExternalLogIn()
                    detectSessionInUrl: false,
                    flowType: "pkce",
                },
            },
        );
        return Supabase.instance;
    }

    /**
     * Current session, or `null` if there is none. A stored session that can no longer be used
     * (e.g. its refresh token expired or was revoked) is cleared and counts as logged out,
     * instead of failing every request that needs it.
     */
    static async loadSession(): Promise<Session | null> {
        const { data, error } = await Supabase.client.auth.getSession();
        if (!error) return data.session;

        console.warn("Discarding a session that can't be used:", error.message);
        await Supabase.client.auth.signOut({ scope: "local" });
        return null;
    }
}

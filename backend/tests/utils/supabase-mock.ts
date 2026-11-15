// Stand-in for src/lib/supabase.ts, so the API tests never reach Supabase. Use it with
//
//     vi.mock("../src/lib/supabase.ts", () => import("./utils/supabase-mock.ts"));
//
// A token is just the auth id of its account: `Authorization: Bearer <auth id>`.
// Anything that is not a uuid is an invalid token.

import { vi } from "vitest";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The auth id the token belongs to: the token itself, or null if it is not a uuid */
export const getSupabaseUser = vi.fn(async (token: string): Promise<string | null> => UUID.test(token) ? token : null);

/** Records the deleted accounts. Make it throw with `mockRejectedValueOnce` to test a failure */
export const deleteSupabaseUser = vi.fn(async (_id: string): Promise<void> => {});

/** Records the deleted picture folders. Make it throw with `mockRejectedValueOnce` to test a failure */
export const deleteSupabaseFolder = vi.fn(async (_authId: string): Promise<void> => {});

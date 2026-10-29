/**
 * Everything about users, in one import:
 * - `Authentication`: logging in and out, the session and its credentials (Supabase Auth).
 * - `Profiles`: profiles stored in the backend (`/api/users`).
 * - `Avatars`: profile pictures stored in Supabase Storage.
 */
export * from "./authentication";
export * from "./profiles";
export * from "./avatars";

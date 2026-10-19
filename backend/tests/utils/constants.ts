// Values shared by the vitest config, the preamble and the tests.

/** Schema the tests run on. The setup scripts only accept the sisinf_* schemas. */
export const SCHEMA = "sisinf_tests";

/** search_path of every connection: PostGIS lives in "extensions", as in Supabase */
export const SEARCH_PATH = `${SCHEMA},extensions,public`;

/**
 * Role the tests act as. It is not a superuser and cannot bypass RLS, so the
 * policies apply to it. It can only read and write rows, like backstage_app.
 */
export const RLS_ROLE = "backstage_rls";

// Supabase Auth ids of the seed users (05_seed.sql)

/** oscar: a fan, and the only admin */
export const OSCAR = "00000000-0000-0000-0000-000000000001";

/** hugo: an artist, owner of both seed posts */
export const HUGO = "00000000-0000-0000-0000-000000000002";

/** marco: an artist without posts, mentioned in "Gira de otoño" */
export const MARCO = "00000000-0000-0000-0000-000000000003";

/** A Supabase Auth user who has not created a profile yet */
export const NEWCOMER = "00000000-0000-0000-0000-000000000004";

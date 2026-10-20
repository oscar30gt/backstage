// Values shared by the preamble and the tests.

/** Schema the tests run on */
export const SCHEMA = "sisinf_tests";

/**
 * Role the tests connect as (.tests.env). It owns the tables, but is not a superuser
 * and RLS is forced (policies.sql), so the policies apply to it.
 */
export const TESTS_ROLE = "backstage_tests";

// Supabase Auth ids of the users the tests create

/** oscar: a fan, and the only admin */
export const OSCAR = "00000000-0000-0000-0000-000000000001";

/** hugo: an artist, owner of both posts */
export const HUGO = "00000000-0000-0000-0000-000000000002";

/** marco: an artist without posts, mentioned in "Gira de otoño" */
export const MARCO = "00000000-0000-0000-0000-000000000003";

/** A Supabase Auth user who has not created a profile yet */
export const NEWCOMER = "00000000-0000-0000-0000-000000000004";

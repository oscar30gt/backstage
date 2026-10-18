-- Schemas of the application and who can use each one. Run once, as postgres, after roles.sql.
-- Requires PostGIS to be enabled in the extensions schema (Database > Extensions in Supabase).
--
-- The three schemas have the same tables. Whoever owns a schema is the only one who can
-- create, alter or drop its tables; other roles can only do what they are granted.
--
--   sisinf_app    Production. Owned by postgres; backstage_app can only read and write rows.
--   sisinf_dev    Development. Owned by postgres; backstage_dev can only read and write rows.
--   sisinf_tests  Tests sandbox. Owned by backstage_tests, so it can do anything inside.

-- ---------------------------------------------------------------------------
-- Production (sisinf_app)
-- ---------------------------------------------------------------------------

CREATE SCHEMA sisinf_app AUTHORIZATION postgres;
GRANT USAGE ON SCHEMA sisinf_app TO backstage_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA sisinf_app
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO backstage_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA sisinf_app
    GRANT USAGE, SELECT ON SEQUENCES TO backstage_app;

-- ---------------------------------------------------------------------------
-- Development (sisinf_dev)
-- ---------------------------------------------------------------------------

CREATE SCHEMA sisinf_dev AUTHORIZATION postgres;
GRANT USAGE ON SCHEMA sisinf_dev TO backstage_dev;

ALTER DEFAULT PRIVILEGES IN SCHEMA sisinf_dev
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO backstage_dev;
ALTER DEFAULT PRIVILEGES IN SCHEMA sisinf_dev
    GRANT USAGE, SELECT ON SEQUENCES TO backstage_dev;

-- ---------------------------------------------------------------------------
-- Tests (sisinf_tests)
-- ---------------------------------------------------------------------------

CREATE SCHEMA sisinf_tests AUTHORIZATION postgres;
GRANT USAGE, CREATE ON SCHEMA sisinf_tests TO backstage_tests;

-- ---------------------------------------------------------------------------
-- Extras
-- ---------------------------------------------------------------------------

-- Every role needs PostGIS (the geography type and the ST_* functions)
GRANT USAGE ON SCHEMA extensions TO backstage_app, backstage_dev, backstage_tests;

-- Supabase API roles (anon, authenticated): no access to our schemas
REVOKE ALL ON SCHEMA sisinf_app, sisinf_dev, sisinf_tests FROM anon, authenticated;
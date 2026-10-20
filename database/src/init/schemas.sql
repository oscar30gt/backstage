-- Schemas of the application and who can use each one. Run once, as postgres, after roles.sql.
-- Requires PostGIS to be enabled in the extensions schema (Database > Extensions in Supabase).
--
-- Whoever owns a schema is the only one who can create, alter or drop its tables; 
-- other roles can only do what they are granted:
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

CREATE SCHEMA sisinf_tests AUTHORIZATION backstage_tests;
ALTER SCHEMA sisinf_tests OWNER TO backstage_tests;

-- ---------------------------------------------------------------------------
-- Extras
-- ---------------------------------------------------------------------------

-- Supabase already contains a "extensions" schema, but local Postgres does not.
-- Tests typically run on local Postgres, so we create it here just in case.
CREATE SCHEMA IF NOT EXISTS extensions AUTHORIZATION postgres;
CREATE EXTENSION IF NOT EXISTS postgis SCHEMA extensions;

-- Every role needs PostGIS (the geography type and the ST_* functions)
GRANT USAGE ON SCHEMA extensions TO backstage_app, backstage_dev, backstage_tests;
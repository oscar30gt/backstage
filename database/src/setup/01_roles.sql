-- Database roles (users) of the application. Run once, as postgres, before schemas.sql.
--
-- There are three schemas with the same tables, and each role works on one of them:
--
--   backstage_app    Production (sisinf_app), the real data. Can only read and write rows
--                    of existing tables: it cannot create, alter, drop or empty anything.
--   backstage_dev    Development (sisinf_dev). Same privileges as backstage_app, so the
--                    application behaves exactly as in production without risking real data.
--   backstage_tests  Tests (sisinf_tests). Owns its schema, so it can do anything inside it:
--                    the usual workflow is to drop everything, build a scenario and test.
--
-- postgres (the Supabase admin) is the only one that changes the structure of
-- sisinf_app and sisinf_dev.
--
-- Roles are created without a password, so nobody can log in until one is set.
-- Passwords are set by hand and never saved in the repository:
--   ALTER ROLE backstage_app PASSWORD '...';

CREATE ROLE backstage_app   LOGIN;
CREATE ROLE backstage_dev   LOGIN;
CREATE ROLE backstage_tests LOGIN;

-- Each role works on its own schema by default, even if the connection does not say which
ALTER ROLE backstage_app   SET search_path = sisinf_app,   extensions, public;
ALTER ROLE backstage_dev   SET search_path = sisinf_dev,   extensions, public;
ALTER ROLE backstage_tests SET search_path = sisinf_tests, extensions, public;

-- Lets postgres act as any backstage role in the SQL editor via SET ROLE <role>
GRANT backstage_app, backstage_dev, backstage_tests TO postgres;
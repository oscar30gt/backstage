-- Database roles (users) of the application. Run once, as postgres.
--
-- There are two schemas with the same tables, and each role works on one of them:
--
--   backstage_app    Production (sisinf_app), the real data. Can only read and write rows
--                    of existing tables: it cannot create, alter, drop or empty anything.
--   backstage_dev    Development (sisinf_dev). Same privileges as backstage_app, so the
--                    application behaves exactly as in production without risking real data.
--
-- Roles are created without a password, so nobody can log in externally until one is set.
-- Passwords are set by hand and never saved in the repository:
--   ALTER ROLE backstage_app PASSWORD '...';

CREATE ROLE backstage_app LOGIN;
CREATE ROLE backstage_dev LOGIN;

-- Each role works on its own schema by default, even if the connection does not say which
ALTER ROLE backstage_app SET search_path = sisinf_app, extensions, public;
ALTER ROLE backstage_dev SET search_path = sisinf_dev, extensions, public;

-- Lets postgres act as any backstage role via SET ROLE <role> without passwords.
GRANT backstage_app, backstage_dev TO postgres;
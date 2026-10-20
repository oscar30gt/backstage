-- Row level security policies for the tables created by ddl.sql.
-- Run it as the owner of the tables after they are created.
--
-- Who is the user: the backend runs every request in a transaction that
-- starts it with:
--     SELECT set_config('app.user_id', '<Supabase Auth id>', true);
-- Without it, the request is anonymous: it can only read.
--
-- Policies are been designed to prevent users from changing data that
-- does not belong to them. Admin users can bypass some of these restrictions
-- as they need to moderate the application's content.
--
-- RLS has no effect on the postgres role.

-- Security guard to prevent accidental execution on a non-backstage schema (public, extensions, etc.).
DO $$
BEGIN
    IF current_schema() NOT IN ('sisinf_app', 'sisinf_dev', 'sisinf_tests') THEN
        RAISE EXCEPTION 'policies.sql: This script only works for sisinf schemas (current schema: %)', current_schema();
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
-- Policies wrap them in (SELECT ...) so they run once per statement, not once per row.

-- Supabase Auth id of the current user, NULL if anonymous
CREATE OR REPLACE FUNCTION app_uid() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

-- Username of the current user (PK of 'users'), NULL if anonymous or without a profile yet
CREATE OR REPLACE FUNCTION app_user() RETURNS text
LANGUAGE sql STABLE
AS $$ SELECT username FROM users WHERE auth_id = app_uid() $$;

-- Whether the current user is an admin (users without a moderation row are not)
CREATE OR REPLACE FUNCTION app_is_admin() RETURNS boolean
LANGUAGE sql STABLE
AS $$ SELECT coalesce((SELECT is_admin FROM moderation WHERE username = app_user()), false) $$;

-- Whether the given post belongs to the current user
CREATE OR REPLACE FUNCTION app_owns_post(post_id bigint) RETURNS boolean
LANGUAGE sql STABLE
AS $$ SELECT EXISTS (SELECT 1 FROM posts WHERE id = post_id AND owner = app_user()) $$;

-- ---------------------------------------------------------------------------
-- Enable RLS for every table in the current schema
-- ---------------------------------------------------------------------------
-- FORCE also applies the policies to the owner of the tables (backstage_tests in
-- sisinf_tests); otherwise the tests would skip them.
-- postgre can always bypass RLS.

DO $$
DECLARE t record;
BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- users: belongs to whoever has its auth_id
-- ---------------------------------------------------------------------------
-- auth_id is compared with app_uid(), not username with app_user(): while signing up
-- the profile does not exist yet, so app_user() is still NULL.
-- Only the owner can edit or delete a profile, not even admins: they moderate
-- through the moderation table instead.

CREATE POLICY users_select ON users FOR SELECT
    USING (true);

CREATE POLICY users_insert ON users FOR INSERT
    WITH CHECK (auth_id = (SELECT app_uid()));

CREATE POLICY users_update ON users FOR UPDATE
    USING (auth_id = (SELECT app_uid()))
    WITH CHECK (auth_id = (SELECT app_uid()));

CREATE POLICY users_delete ON users FOR DELETE
    USING (auth_id = (SELECT app_uid()));

-- ---------------------------------------------------------------------------
-- moderation: belongs to admins. Anyone can see who is an admin or banned.
-- ---------------------------------------------------------------------------
-- Only admins can add, change or remove rows, so nobody can make themselves admin
-- or unban themselves. The first admin has to be added with a role that bypasses RLS.
-- No recursion: app_is_admin() reads moderation, which only runs moderation_select.

CREATE POLICY moderation_select ON moderation FOR SELECT
    USING (true);

CREATE POLICY moderation_insert_admin ON moderation FOR INSERT
    WITH CHECK ((SELECT app_is_admin()));

CREATE POLICY moderation_update_admin ON moderation FOR UPDATE
    USING ((SELECT app_is_admin()))
    WITH CHECK ((SELECT app_is_admin()));

CREATE POLICY moderation_delete_admin ON moderation FOR DELETE
    USING ((SELECT app_is_admin()));

-- ---------------------------------------------------------------------------
-- settings: belongs to owner. Private, and deleted together with its user.
-- ---------------------------------------------------------------------------

CREATE POLICY settings_select ON settings FOR SELECT
    USING (owner = (SELECT app_user()));

CREATE POLICY settings_insert ON settings FOR INSERT
    WITH CHECK (owner = (SELECT app_user()));

CREATE POLICY settings_update ON settings FOR UPDATE
    USING (owner = (SELECT app_user()))
    WITH CHECK (owner = (SELECT app_user()));

-- ---------------------------------------------------------------------------
-- artists: belongs to username
-- ---------------------------------------------------------------------------

CREATE POLICY artists_select ON artists FOR SELECT
    USING (true);

CREATE POLICY artists_insert ON artists FOR INSERT
    WITH CHECK (username = (SELECT app_user()));

CREATE POLICY artists_update ON artists FOR UPDATE
    USING (username = (SELECT app_user()))
    WITH CHECK (username = (SELECT app_user()));

CREATE POLICY artists_delete ON artists FOR DELETE
    USING (username = (SELECT app_user()));

-- ---------------------------------------------------------------------------
-- following: belongs to follower
-- ---------------------------------------------------------------------------

CREATE POLICY following_select ON following FOR SELECT
    USING (true);

CREATE POLICY following_insert ON following FOR INSERT
    WITH CHECK (follower = (SELECT app_user()));

CREATE POLICY following_delete ON following FOR DELETE
    USING (follower = (SELECT app_user()));

-- ---------------------------------------------------------------------------
-- posts: belongs to owner
-- ---------------------------------------------------------------------------

CREATE POLICY posts_select ON posts FOR SELECT
    USING (true);

CREATE POLICY posts_insert ON posts FOR INSERT
    WITH CHECK (owner = (SELECT app_user()));

-- WITH CHECK: a post cannot be handed over to another artist
CREATE POLICY posts_update ON posts FOR UPDATE
    USING (owner = (SELECT app_user()))
    WITH CHECK (owner = (SELECT app_user()));

CREATE POLICY posts_delete ON posts FOR DELETE
    USING (owner = (SELECT app_user()));

-- Admins can delete any post (moderation)
CREATE POLICY posts_delete_admin ON posts FOR DELETE
    USING ((SELECT app_is_admin()));

-- ---------------------------------------------------------------------------
-- venues: belong to nobody
-- ---------------------------------------------------------------------------
-- Shared by every post, so any registered user can add one, but nobody can change
-- or delete them from the app.

CREATE POLICY venues_select ON venues FOR SELECT
    USING (true);

CREATE POLICY venues_insert ON venues FOR INSERT
    WITH CHECK ((SELECT app_user()) IS NOT NULL);

-- ---------------------------------------------------------------------------
-- concerts: belong to the owner of their post
-- ---------------------------------------------------------------------------

CREATE POLICY concerts_select ON concerts FOR SELECT
    USING (true);

CREATE POLICY concerts_insert ON concerts FOR INSERT
    WITH CHECK (app_owns_post(post));

-- WITH CHECK: a concert cannot be moved to someone else's post
CREATE POLICY concerts_update ON concerts FOR UPDATE
    USING (app_owns_post(post))
    WITH CHECK (app_owns_post(post));

CREATE POLICY concerts_delete ON concerts FOR DELETE
    USING (app_owns_post(post));

-- ---------------------------------------------------------------------------
-- likes: belongs to liker
-- ---------------------------------------------------------------------------

CREATE POLICY likes_select ON likes FOR SELECT
    USING (true);

CREATE POLICY likes_insert ON likes FOR INSERT
    WITH CHECK (liker = (SELECT app_user()));

CREATE POLICY likes_delete ON likes FOR DELETE
    USING (liker = (SELECT app_user()));

-- ---------------------------------------------------------------------------
-- comments: belongs to author
-- ---------------------------------------------------------------------------

CREATE POLICY comments_select ON comments FOR SELECT
    USING (true);

-- Also requires the post to have comments enabled
CREATE POLICY comments_insert ON comments FOR INSERT
    WITH CHECK (author = (SELECT app_user())
                AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post AND p.comments_enabled));

CREATE POLICY comments_update ON comments FOR UPDATE
    USING (author = (SELECT app_user()))
    WITH CHECK (author = (SELECT app_user()));

CREATE POLICY comments_delete ON comments FOR DELETE
    USING (author = (SELECT app_user()));

-- Admins can delete any comment (moderation)
CREATE POLICY comments_delete_admin ON comments FOR DELETE
    USING ((SELECT app_is_admin()));

-- ---------------------------------------------------------------------------
-- post_mentions: belong to the owner of their post
-- ---------------------------------------------------------------------------

CREATE POLICY post_mentions_select ON post_mentions FOR SELECT
    USING (true);

CREATE POLICY post_mentions_insert ON post_mentions FOR INSERT
    WITH CHECK (app_owns_post(post));

CREATE POLICY post_mentions_delete ON post_mentions FOR DELETE
    USING (app_owns_post(post));

-- ---------------------------------------------------------------------------
-- reports: belongs to reporter. Private: only the reporter and admins see them.
-- ---------------------------------------------------------------------------

CREATE POLICY reports_select ON reports FOR SELECT
    USING (reporter = (SELECT app_user()));

CREATE POLICY reports_insert ON reports FOR INSERT
    WITH CHECK (reporter = (SELECT app_user()));

-- WITH CHECK: a report cannot be handed over to another user
CREATE POLICY reports_update ON reports FOR UPDATE
    USING (reporter = (SELECT app_user()))
    WITH CHECK (reporter = (SELECT app_user()));

CREATE POLICY reports_delete ON reports FOR DELETE
    USING (reporter = (SELECT app_user()));

-- Admins can see, change and delete any report (moderation)
CREATE POLICY reports_select_admin ON reports FOR SELECT
    USING ((SELECT app_is_admin()));

CREATE POLICY reports_update_admin ON reports FOR UPDATE
    USING ((SELECT app_is_admin()))
    WITH CHECK ((SELECT app_is_admin()));

CREATE POLICY reports_delete_admin ON reports FOR DELETE
    USING ((SELECT app_is_admin()));

-- ---------------------------------------------------------------------------
-- been: belongs to who
-- ---------------------------------------------------------------------------

CREATE POLICY been_select ON been FOR SELECT
    USING (true);

CREATE POLICY been_insert ON been FOR INSERT
    WITH CHECK (who = (SELECT app_user()));

-- Changing the rating
CREATE POLICY been_update ON been FOR UPDATE
    USING (who = (SELECT app_user()))
    WITH CHECK (who = (SELECT app_user()));

CREATE POLICY been_delete ON been FOR DELETE
    USING (who = (SELECT app_user()));

-- ---------------------------------------------------------------------------
-- wanna_go: belongs to who
-- ---------------------------------------------------------------------------

CREATE POLICY wanna_go_select ON wanna_go FOR SELECT
    USING (true);

CREATE POLICY wanna_go_insert ON wanna_go FOR INSERT
    WITH CHECK (who = (SELECT app_user()));

CREATE POLICY wanna_go_delete ON wanna_go FOR DELETE
    USING (who = (SELECT app_user()));
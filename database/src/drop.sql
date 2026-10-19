-- Drops every backstage table of the current schema, to start again from scratch.
-- Meant for sisinf_tests: run it as backstage_tests, which works on sisinf_tests by default
-- and has no access to the other schemas.

DO $$
BEGIN
    IF current_schema() <> 'sisinf_tests' THEN
        RAISE EXCEPTION 'drop.sql only runs on sisinf_tests (current schema: %)', current_schema();
    END IF;
END $$;

-- Children first; CASCADE also removes whatever depends on each table
DROP TABLE IF EXISTS wanna_go, been, reports, post_mentions, likes, comments, concerts,
                     venues, posts, following, moderation, settings, artists, users CASCADE;
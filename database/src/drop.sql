-- Drops every backstage table of the current schema, to start again from scratch.

-- Security guard to prevent accidental execution on the production schema (sisinf_app).
DO $$
BEGIN
    IF current_schema() NOT IN ('sisinf_tests', 'sisinf_dev') THEN
        RAISE EXCEPTION 'drop.sql only runs on sisinf_tests and sisinf_dev (current schema: %)', current_schema();
    END IF;
END $$;

-- Children first; CASCADE also removes whatever depends on each table
DROP TABLE IF EXISTS wanna_go, been, reports, post_mentions, likes, comments, concerts,
                     venues, posts, following, moderation, settings, artists, users CASCADE;

-- Other entities can be dropped here...
-- Drops every backstage table of the current schema, to start again from scratch.

-- Security guard to prevent accidental execution on the production schema (sisinf_app).
DO $$
BEGIN
    IF current_schema() <> 'sisinf_dev' THEN
        RAISE EXCEPTION 'drop.sql only runs on sisinf_dev (current schema: %)', current_schema();
    END IF;
END $$;

-- Children first; CASCADE also removes whatever depends on each table
DROP TABLE IF EXISTS genre_affinity, wanna_go, been, reports, mentions, likes, comments, concerts,
                     posts, blocked, following, artists, users CASCADE;

-- Functions of the recommendations, whose triggers went with their tables
DROP FUNCTION IF EXISTS on_like_change(), on_wanna_go_change(), on_been_change(), adjust_genre_affinity(text, text, real);

-- Types, once no table uses them. genre_values() after the domain that uses it
DROP DOMAIN IF EXISTS url, genre;
DROP FUNCTION IF EXISTS genre_values();

-- Other entities can be dropped here...
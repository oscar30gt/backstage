-- Fills the tables with the data set of database/data (CSV files, one per table).
-- Run it right after ddl.sql and genre_affinity.sql, on empty tables, as postgres, with psql
-- from the database/data folder (\copy reads the files from there):
--   cd database/data
--   psql -c "SET search_path TO sisinf_{dev|app}, extensions" -f ../src/data.sql
--
-- The files keep the ids of the rows, so the identity sequences are moved past them at the end.
-- Only some users have genre_affinity (drake, taylor swift, fan and admin), with their initial weights: the triggers
-- of likes, wanna_go and been update them as those files are loaded, and change nothing for the rest.

\set ON_ERROR_STOP on

-- Security guard to prevent accidental execution on a non-backstage schema (public, extensions, etc.).
DO $$
BEGIN
    IF current_schema() NOT IN ('sisinf_app', 'sisinf_dev') THEN
        RAISE EXCEPTION 'data.sql: This script only works for sisinf schemas (current schema: %)', current_schema();
    END IF;
END $$;

BEGIN;

-- In the order of the references: users and artists first, the rows that reference them after
\copy users          FROM 'users_rows.csv'          WITH (FORMAT csv, HEADER true)
\copy users          FROM 'artists_users_rows.csv'  WITH (FORMAT csv, HEADER true)
\copy artists        FROM 'artists_rows.csv'        WITH (FORMAT csv, HEADER true)
\copy posts          FROM 'posts_rows.csv'          WITH (FORMAT csv, HEADER true)
\copy concerts       FROM 'concerts_rows.csv'       WITH (FORMAT csv, HEADER true)
\copy mentions       FROM 'mentions_rows.csv'       WITH (FORMAT csv, HEADER true)
\copy following      FROM 'following_rows.csv'      WITH (FORMAT csv, HEADER true)
\copy comments       FROM 'comments_rows.csv'       WITH (FORMAT csv, HEADER true)
\copy genre_affinity FROM 'genre_affinity_rows.csv' WITH (FORMAT csv, HEADER true)
\copy likes          FROM 'likes_rows.csv'          WITH (FORMAT csv, HEADER true)
\copy been           FROM 'been_rows.csv'           WITH (FORMAT csv, HEADER true)
\copy wanna_go       FROM 'wanna_go_rows.csv'       WITH (FORMAT csv, HEADER true)

-- The biographies write their line breaks as \n
UPDATE artists SET biography = replace(biography, '\n', E'\n') WHERE strpos(biography, '\n') > 0;

-- New rows get the ids after the ones of the files
SELECT setval(pg_get_serial_sequence('posts', 'id'),    (SELECT COALESCE(MAX(id), 0) + 1 FROM posts),    false);
SELECT setval(pg_get_serial_sequence('concerts', 'id'), (SELECT COALESCE(MAX(id), 0) + 1 FROM concerts), false);
SELECT setval(pg_get_serial_sequence('comments', 'id'), (SELECT COALESCE(MAX(id), 0) + 1 FROM comments), false);

COMMIT;

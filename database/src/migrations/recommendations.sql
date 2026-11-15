-- Brings a database created before the recommendations up to date: the genre type, the genre_affinity
-- table and its triggers. New databases don't need it: ddl.sql and genre_affinity.sql already create all of this.
--
-- Run it once per schema, as postgres, with the search_path set to it first:
--   SET search_path TO sisinf_{dev|app}, extensions;
--
-- It runs in a single transaction: if anything fails, nothing changes.

BEGIN;

-- Security guard to prevent accidental execution on a non-backstage schema (public, extensions, etc.).
DO $$
BEGIN
    IF current_schema() NOT IN ('sisinf_app', 'sisinf_dev') THEN
        RAISE EXCEPTION 'recommendations.sql: This script only works for sisinf schemas (current schema: %)', current_schema();
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. The genre type, as in ddl.sql
-- ---------------------------------------------------------------------------

-- Genres: the fixed list of the app, in lowercase. The same list is in frontend/lib/genres.ts
-- (display names) and backend/src/lib/genres.ts; a backend test checks that they match.
-- genre_values() is the only copy in the database: the domain, the seed and the migration use it.
CREATE FUNCTION genre_values() RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
    SELECT ARRAY['pop', 'rock', 'indie', 'hip-hop', 'rap', 'r&b', 'reggaeton', 'latin',
                 'electronic', 'techno', 'house', 'jazz', 'blues', 'soul', 'funk', 'metal',
                 'punk', 'folk', 'country', 'classical', 'flamenco', 'k-pop']
$$;

-- A violation reports the constraint genre_valid, not the column.
CREATE DOMAIN genre AS text CONSTRAINT genre_valid CHECK (VALUE = ANY (genre_values()));

-- ---------------------------------------------------------------------------
-- 2. The free-text genres saved until now, cleaned to the genres of the app
-- ---------------------------------------------------------------------------

-- A genre trimmed and lowercased, with the usual spellings of the genres whose value has symbols
CREATE FUNCTION pg_temp.clean_genre(value text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT CASE lower(trim(value))
               WHEN 'hip hop' THEN 'hip-hop'
               WHEN 'r and b' THEN 'r&b'
               WHEN 'rnb'     THEN 'r&b'
               WHEN 'kpop'    THEN 'k-pop'
               WHEN 'k pop'   THEN 'k-pop'
               ELSE lower(trim(value))
           END
$$;

-- A post keeps its genre only if it is one of the app
UPDATE posts SET genre = pg_temp.clean_genre(genre) WHERE genre IS NOT NULL;
UPDATE posts SET genre = NULL WHERE genre <> ALL (genre_values());

-- An artist keeps the genres of the app, each once, in the order they were
UPDATE artists a
SET genres = ARRAY(
    SELECT g.value
    FROM (SELECT pg_temp.clean_genre(t.value) AS value, t.position
          FROM unnest(a.genres) WITH ORDINALITY AS t(value, position)) g
    WHERE g.value = ANY (genre_values())
    GROUP BY g.value
    ORDER BY min(g.position)
);

-- ---------------------------------------------------------------------------
-- 3. The columns with genres, now of the genre type
-- ---------------------------------------------------------------------------

ALTER TABLE posts ALTER COLUMN genre TYPE genre;

-- The default is set again, as genre[]
ALTER TABLE artists
    ALTER COLUMN genres DROP DEFAULT,
    ALTER COLUMN genres TYPE genre[] USING genres::genre[],
    ALTER COLUMN genres SET DEFAULT '{}';

-- How much each user likes each genre (the genre -> weight map of the recommendations).
-- Every user has one row per genre, created at sign up, and the weights of a user always sum 100.
-- They are only changed by the triggers below, as a side effect of likes, wanna go and been.
CREATE TABLE genre_affinity (
    username text   NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    genre    genre  NOT NULL,
    weight   real   NOT NULL,
    PRIMARY KEY (username, genre),
    CONSTRAINT genre_affinity_weight CHECK (weight >= 0)
);

-- ---------------------------------------------------------------------------
-- 4. The functions and triggers of the recommendations, as in genre_affinity.sql
--    (copied here so the whole migration runs in one transaction)
-- ---------------------------------------------------------------------------

-- Adds delta to one genre of a user (clamped at 0) and normalizes the weights of the user back to 100.
-- On insert (delta > 0) the genre goes up and normalization shrinks every weight, so older interactions
-- count less over time. On delete (delta < 0) that shrink is undone first, then delta is subtracted:
-- deleting right after inserting returns to the exact previous state, and deleting an old interaction
-- still removes its whole delta (clamped at 0).
-- The rows of the user are locked first, so two interactions at the same time are applied one after the other.
-- SET search_path FROM CURRENT: the function works on the schema this script was run on.
CREATE FUNCTION adjust_genre_affinity(target_user text, target_genre text, delta real) RETURNS void
LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
    PERFORM 1 FROM genre_affinity WHERE username = target_user FOR UPDATE;

    UPDATE genre_affinity a
    SET weight = s.raw * 100 / s.total
    FROM (
        SELECT genre, raw, SUM(raw) OVER () AS total
        FROM (
            SELECT genre, GREATEST(
                       CASE WHEN delta >= 0 THEN weight ELSE weight * (100 - delta) / 100 END
                       + CASE WHEN genre = target_genre THEN delta ELSE 0 END,
                       0) AS raw
            FROM genre_affinity
            WHERE username = target_user
        ) r
    ) s
    WHERE a.username = target_user AND a.genre = s.genre AND s.total > 0;
END $$;

-- Trigger of likes, wanna_go and been: the delta is its argument, positive, and negated on delete.
-- The genre is the one of the post (of the concert, for wanna_go and been). Nothing changes when the post
-- has no genre, or when the post is being deleted (its likes, wanna go and been are deleted by cascade,
-- and the post is no longer found): deleting content does not change what a user has shown to like.
CREATE FUNCTION on_interaction_change() RETURNS trigger
LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
DECLARE
    delta      real := TG_ARGV[0]::real;
    rec        record;
    post_genre text;
BEGIN
    IF TG_OP = 'INSERT' THEN
        rec := NEW;
    ELSE
        rec := OLD;
        delta := -delta;
    END IF;

    IF TG_TABLE_NAME = 'likes' THEN
        SELECT p.genre INTO post_genre FROM posts p WHERE p.id = rec.post;
    ELSE
        SELECT p.genre INTO post_genre FROM concerts c JOIN posts p ON p.id = c.post WHERE c.id = rec.concert;
    END IF;

    IF post_genre IS NOT NULL THEN
        PERFORM adjust_genre_affinity(rec.username, post_genre, delta);
    END IF;
    RETURN NULL;
END $$;

CREATE TRIGGER likes_genre_affinity    AFTER INSERT OR DELETE ON likes    FOR EACH ROW EXECUTE FUNCTION on_interaction_change('1');
CREATE TRIGGER wanna_go_genre_affinity AFTER INSERT OR DELETE ON wanna_go FOR EACH ROW EXECUTE FUNCTION on_interaction_change('2');
CREATE TRIGGER been_genre_affinity     AFTER INSERT OR DELETE ON been     FOR EACH ROW EXECUTE FUNCTION on_interaction_change('3');

-- ---------------------------------------------------------------------------
-- 5. The genre map of every existing user: uniform, as their favorites are unknown
-- ---------------------------------------------------------------------------

INSERT INTO genre_affinity (username, genre, weight)
SELECT u.username, g, 100.0 / 22
FROM users u CROSS JOIN unnest(genre_values()) AS g
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 6. Their interactions so far, replayed, so they get a personalized feed too
-- ---------------------------------------------------------------------------

-- Oldest first, as if the triggers had existed: likes, then wanna go, then been (which has no date)
DO $$
DECLARE
    interaction record;
BEGIN
    FOR interaction IN
        SELECT l.username, p.genre, 1 AS delta
        FROM likes l JOIN posts p ON p.id = l.post
        WHERE p.genre IS NOT NULL
        ORDER BY l.creation_date
    LOOP
        PERFORM adjust_genre_affinity(interaction.username, interaction.genre, interaction.delta);
    END LOOP;

    FOR interaction IN
        SELECT w.username, p.genre, 2 AS delta
        FROM wanna_go w JOIN concerts c ON c.id = w.concert JOIN posts p ON p.id = c.post
        WHERE p.genre IS NOT NULL
        ORDER BY w.creation_date
    LOOP
        PERFORM adjust_genre_affinity(interaction.username, interaction.genre, interaction.delta);
    END LOOP;

    FOR interaction IN
        SELECT b.username, p.genre, 3 AS delta
        FROM been b JOIN concerts c ON c.id = b.concert JOIN posts p ON p.id = c.post
        WHERE p.genre IS NOT NULL
    LOOP
        PERFORM adjust_genre_affinity(interaction.username, interaction.genre, interaction.delta);
    END LOOP;
END $$;

COMMIT;

-- The functions and triggers of the recommendations: they keep the genre_affinity of each user
-- (created by ddl.sql) up to date as it likes posts, wants to go to concerts and has been to them.
-- No code outside the database changes the weights.
--
-- Run it right after ddl.sql, on the same schema, as postgres:
--   SET search_path TO sisinf_{dev|app}, extensions;

-- Security guard to prevent accidental execution on a non-backstage schema (public, extensions, etc.).
DO $$
BEGIN
    IF current_schema() NOT IN ('sisinf_app', 'sisinf_dev') THEN
        RAISE EXCEPTION 'genre_affinity.sql: This script only works for sisinf schemas (current schema: %)', current_schema();
    END IF;
END $$;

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
    -- Lock the rows of the user to avoid concurrent updates.
    PERFORM 1 FROM genre_affinity WHERE username = target_user FOR UPDATE;

    -- Add delta to the target genre.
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

-- Triggers of likes, wanna_go and been: they add 1, 2 or 3 to the genre of the post (of the concert, for
-- wanna_go and been) when a row is inserted, and subtract it when it is deleted. NEW is null on delete and
-- OLD on insert, so COALESCE takes the row either way. Nothing changes when the post has no genre, or when
-- the post is being deleted (its likes, wanna go and been are deleted by cascade, and the post is no longer
-- found): deleting content does not change what a user has shown to like.

CREATE FUNCTION on_like_change() RETURNS trigger
LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
    PERFORM adjust_genre_affinity(COALESCE(NEW.username, OLD.username), p.genre,
                                  CASE TG_OP WHEN 'INSERT' THEN 1 ELSE -1 END)
    FROM posts p
    WHERE p.id = COALESCE(NEW.post, OLD.post) AND p.genre IS NOT NULL;
    RETURN NULL;
END $$;

CREATE FUNCTION on_wanna_go_change() RETURNS trigger
LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
    PERFORM adjust_genre_affinity(COALESCE(NEW.username, OLD.username), p.genre,
                                  CASE TG_OP WHEN 'INSERT' THEN 2 ELSE -2 END)
    FROM concerts c JOIN posts p ON p.id = c.post
    WHERE c.id = COALESCE(NEW.concert, OLD.concert) AND p.genre IS NOT NULL;
    RETURN NULL;
END $$;

CREATE FUNCTION on_been_change() RETURNS trigger
LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
BEGIN
    PERFORM adjust_genre_affinity(COALESCE(NEW.username, OLD.username), p.genre,
                                  CASE TG_OP WHEN 'INSERT' THEN 3 ELSE -3 END)
    FROM concerts c JOIN posts p ON p.id = c.post
    WHERE c.id = COALESCE(NEW.concert, OLD.concert) AND p.genre IS NOT NULL;
    RETURN NULL;
END $$;

CREATE TRIGGER likes_genre_affinity    AFTER INSERT OR DELETE ON likes    FOR EACH ROW EXECUTE FUNCTION on_like_change();
CREATE TRIGGER wanna_go_genre_affinity AFTER INSERT OR DELETE ON wanna_go FOR EACH ROW EXECUTE FUNCTION on_wanna_go_change();
CREATE TRIGGER been_genre_affinity     AFTER INSERT OR DELETE ON been     FOR EACH ROW EXECUTE FUNCTION on_been_change();

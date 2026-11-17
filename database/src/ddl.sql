-- Creates every Backstage table. The same script is used for both schemas
-- (sisinf_app and sisinf_dev).
--
-- backstage_app and backstage_dev have no permission to create tables, so connect
-- as postgres and set the search_path to the desired schema first:
--   SET search_path TO sisinf_{dev|app}, extensions;
--
-- Consider running drop.sql first to remove any existing tables.
-- Then run genre_affinity.sql, which creates the functions and triggers of the recommendations.

-- Security guard to prevent accidental execution on a non-backstage schema (public, extensions, etc.).
DO $$
BEGIN
    IF current_schema() NOT IN ('sisinf_app', 'sisinf_dev') THEN
        RAISE EXCEPTION 'ddl.sql: This script only works for sisinf schemas (current schema: %)', current_schema();
    END IF;
END $$;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

-- URLs (avatars, banners, tickets): text of at most 512 characters. Shared by every URL column,
-- so they all have the same limit. A violation reports the constraint url_length, not the column.
CREATE DOMAIN url AS text CONSTRAINT url_length CHECK (char_length(VALUE) <= 512);

-- Genres: the fixed list of the app, saved as they are shown (e.g. 'Hip-Hop'). The same list is in
-- frontend/lib/genres.ts and backend/src/lib/genres.ts; a backend test checks that they match.
-- genre_values() is the only copy in the database: the domain and the seed use it.
CREATE FUNCTION genre_values() RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
    SELECT ARRAY['Pop', 'Rock', 'Indie', 'Hip-Hop', 'Rap', 'R&B', 'Reggaeton', 'Latin',
                 'Electronic', 'Techno', 'House', 'Jazz', 'Blues', 'Soul', 'Funk', 'Metal',
                 'Punk', 'Folk', 'Country', 'Classical', 'Flamenco', 'K-Pop']
$$;

-- A violation reports the constraint genre_valid, not the column.
CREATE DOMAIN genre AS text CONSTRAINT genre_valid CHECK (VALUE = ANY (genre_values()));

-- ---------------------------------------------------------------------------
-- Users and artists
-- ---------------------------------------------------------------------------

-- All app users, including artists.
-- Authentication is handled via Supabase Auth, which generates a unique auth_id for each user.
CREATE TABLE users (
    username            text PRIMARY KEY, -- Immutable (no cascade needed)
    name                text NOT NULL,
    avatar_url          url,
    auth_id             uuid NOT NULL UNIQUE,
    settings            jsonb NOT NULL DEFAULT '{}'::jsonb,
    artist_request_date timestamptz,
    artist_request_pending boolean NOT NULL DEFAULT false,
    is_admin  boolean NOT NULL DEFAULT false,
    is_banned boolean NOT NULL DEFAULT false,

    -- Usernames must be lowercase, 3-30 characters, and only contain letters, digits and underscores.
    CONSTRAINT users_username_format CHECK (username ~ '^[a-z0-9_]{3,30}$'),
    -- Limit display names to 60 characters
    CONSTRAINT users_name_length CHECK (char_length(name) <= 60),
    -- Limit settings to 4 KB and ensure it is a JSON object.
    CONSTRAINT users_settings_size CHECK (jsonb_typeof(settings) = 'object' AND octet_length(settings::text) <= 4096),
    -- A pending request always has a date
    CONSTRAINT users_artist_request_pending CHECK (NOT artist_request_pending OR artist_request_date IS NOT NULL)
);

-- Artists are users with an artist profile (specialization of base users).
CREATE TABLE artists (
    username  text PRIMARY KEY REFERENCES users(username) ON DELETE CASCADE,
    biography text,
    genres    genre[] NOT NULL DEFAULT '{}',
    city      text
);

-- Users following artists (N:M between users and artists).
CREATE TABLE following (
    follower      text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    artist        text NOT NULL REFERENCES artists(username) ON DELETE CASCADE,
    creation_date timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (follower, artist),
    -- Users cannot follow themselves (artist profiles are also users)
    CONSTRAINT following_no_self_follow CHECK (follower <> artist)
);

-- Users blocking other users (N:M between users and users). username blocks blocked: blocked
-- sees username as "User not found" and none of its content, and username stops seeing blocked's
-- content in the feed and the search.
CREATE TABLE blocked (
    username      text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    blocked       text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    creation_date timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (username, blocked),
    -- Users cannot block themselves
    CONSTRAINT blocked_no_self_block CHECK (username <> blocked)
);

-- --------------------------------------------------------------------------
-- Posts and concerts
-- ---------------------------------------------------------------------------

-- Posts created by artists. A post announces one concert (single) or several (tour).
-- Ids are always generated by the database.
CREATE TABLE posts (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title            text NOT NULL,
    description      text,
    banner_url       url,
    theme_color      text NOT NULL DEFAULT '#000000',
    genre            genre,
    age_rating       smallint,
    comments_enabled boolean NOT NULL DEFAULT true,
    owner            text NOT NULL REFERENCES artists(username) ON DELETE CASCADE,
    creation_date    timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Individual concert dates of a post (1:N). The venue is stored in the concert itself, as it comes
-- from an external API (Photon), or is typed by the artist when the API doesn't have it.
-- Coordinates are stored as a geography point so distances are computed in meters.
CREATE TABLE concerts (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    post        bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    start_time  timestamp NOT NULL, -- Dates are relative to the venue's timezone so everyone sees the same time.
    end_time    timestamp,
    min_price   smallint,
    max_price   smallint,
    tickets_url url,

    -- Venue info
    venue_name     text NOT NULL,          -- shown everywhere, required
    venue_location geography(Point, 4326), -- null for custom venues: no map, never near a point
    venue_meta     jsonb,                  -- display-only extras from the external API, e.g. {osmId, city, country}

    -- A concert cannot end before it starts
    CONSTRAINT concerts_end_after_start CHECK (end_time IS NULL OR end_time >= start_time),
    -- Limit venue_meta to 1 KB and ensure it is a JSON object.
    CONSTRAINT concerts_venue_meta CHECK (venue_meta IS NULL OR (jsonb_typeof(venue_meta) = 'object' AND octet_length(venue_meta::text) <= 1024))
);

-- ---------------------------------------------------------------------------
-- Interactions with posts
-- ---------------------------------------------------------------------------

-- Users liking posts (N:M). A user can like a post only once.
CREATE TABLE likes (
    username      text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    post          bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    creation_date timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (username, post)
);

-- Comments on posts. parent is set when the comment replies to another one,
-- and replies are deleted together with the comment they answer.
CREATE TABLE comments (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author        text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    post          bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    creation_date timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    content       text NOT NULL,
    parent        bigint REFERENCES comments(id) ON DELETE CASCADE
);

-- Artists mentioned in posts (N:M between posts and artists).
CREATE TABLE mentions (
    post   bigint NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    artist text NOT NULL REFERENCES artists(username) ON DELETE CASCADE,
    PRIMARY KEY (post, artist)
);

-- Reports of users, posts, comments or concerts.
-- A report can target exactly one of these four entities. 
CREATE TABLE reports (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reporter      text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    reported_user text   REFERENCES users(username) ON DELETE CASCADE,
    post          bigint REFERENCES posts(id)       ON DELETE CASCADE,
    comment       bigint REFERENCES comments(id)    ON DELETE CASCADE,
    concert       bigint REFERENCES concerts(id)    ON DELETE CASCADE,
    reason        text,
    creation_date timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Exactly one target per report
    CONSTRAINT reports_single_target CHECK (num_nonnulls(reported_user, post, comment, concert) = 1),
    -- Users cannot report themselves
    CONSTRAINT reports_no_self_report CHECK (reporter <> reported_user),
    -- The same user cannot report the same thing twice
    CONSTRAINT reports_no_duplicates UNIQUE NULLS NOT DISTINCT (reporter, reported_user, post, comment, concert)
);

-- ---------------------------------------------------------------------------
-- Concert attendance
-- ---------------------------------------------------------------------------

-- Concerts a user has been to, with an optional 1-5 rating (null: not rated).
CREATE TABLE been (
    username text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    concert  bigint NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    rating   smallint,
    PRIMARY KEY (username, concert),
    CONSTRAINT been_rating_range CHECK (rating IS NULL OR rating BETWEEN 1 AND 5)
);

-- Concerts a user wants to go to.
CREATE TABLE wanna_go (
    username      text NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    concert       bigint NOT NULL REFERENCES concerts(id) ON DELETE CASCADE,
    creation_date timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (username, concert)
);

-- ---------------------------------------------------------------------------
-- Genre affinity
-- ---------------------------------------------------------------------------

-- How much each user likes each genre (the genre -> weight map of the recommendations).
-- Every user has one row per genre, created at sign up, and the weights of a user always sum 100.
-- They are only changed by the triggers of genre_affinity.sql, as a side effect of likes, wanna go and been.
CREATE TABLE genre_affinity (
    username text   NOT NULL REFERENCES users(username) ON DELETE CASCADE,
    genre    genre  NOT NULL,
    weight   real   NOT NULL,
    PRIMARY KEY (username, genre),
    CONSTRAINT genre_affinity_weight CHECK (weight >= 0)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
-- Primary keys and UNIQUE columns already have an index. A composite primary key
-- only helps lookups by its first column, so the second column of each N:M table
-- gets its own index. The rest support foreign key joins and frequent filters.

CREATE INDEX idx_posts_owner             ON posts(owner);
CREATE INDEX idx_posts_genre             ON posts(genre);
CREATE INDEX idx_concerts_post           ON concerts(post);
CREATE INDEX idx_concerts_venue_location ON concerts USING GIST (venue_location);
CREATE INDEX idx_comments_author         ON comments(author);
CREATE INDEX idx_comments_post           ON comments(post);
CREATE INDEX idx_comments_parent         ON comments(parent);
CREATE INDEX idx_likes_post              ON likes(post);
CREATE INDEX idx_mentions_artist         ON mentions(artist);
CREATE INDEX idx_reports_reported_user   ON reports(reported_user);
CREATE INDEX idx_reports_post            ON reports(post);
CREATE INDEX idx_reports_comment         ON reports(comment);
CREATE INDEX idx_reports_concert         ON reports(concert);
CREATE INDEX idx_been_concert            ON been(concert);
CREATE INDEX idx_wanna_go_concert        ON wanna_go(concert);
CREATE INDEX idx_following_artist        ON following(artist);
CREATE INDEX idx_blocked_blocked         ON blocked(blocked);
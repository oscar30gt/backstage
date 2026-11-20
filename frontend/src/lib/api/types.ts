// What the backend API sends and receives, as documented in `backend/API_REFERENCE.md`.
// The shapes it returns keep the backend's names (`UserRes`, `PostRes`...). Each endpoint's own types
// are named after its method in `API`: `<Method>Body`, `<Method>Query` and `<Method>Response`.
// Endpoints answering 204 have no response type. Dates come as ISO strings.

// ---- Shapes the API returns ----

/**
 * Public profile of a user.
 */
export type UserRes = {

    /**
     * Unique handle. It can't be changed.
     */
    username: string;

    /**
     * Display name.
     */
    name: string;

    /**
     * Profile picture, or `null` if there is none.
     */
    avatarUrl: string | null;
};

/** Public profile of a user, plus its moderation flags. Only admins get it. */
export type ModeratedUserRes = UserRes & {

    /** Whether the user is an admin. */
    isAdmin: boolean;

    /** Whether the user is banned. */
    isBanned: boolean;

    /** When it made its pending artist request. Only listed with `pending_request: true`. */
    requestedAt?: string;
};

/** Account of the logged user: its public profile, its roles and its settings. */
export type AccountRes = UserRes & {

    /** Whether the user is an admin. */
    isAdmin: boolean;

    /** Whether the user has an artist profile. */
    isArtist: boolean;

    /** Settings saved by the frontend, a JSON object of up to 4 KB. */
    settings: Record<string, unknown>;
};

/**
 * Request of a user to become an artist. Both fields are `null` if there is no request.
 */
export type ArtistRequestRes = {

    /**
     * When it was made.
     */
    creationDate: string | null;

    /**
     * `"pending"` while an admin reviews it, `"rejected"`, or `"accepted"` once the user is an artist.
     */
    status: "pending" | "rejected" | "accepted" | null;
};

/**
 * Artist profile of a user.
 */
export type ArtistRes = {

    /**
     * Username of the artist.
     */
    username: string;

    /**
     * About the artist, or `null` if not set.
     */
    biography: string | null;

    /**
     * Where the artist is from, or `null` if not set.
     */
    city: string | null;

    /**
     * Number of followers, banned ones not counted.
     */
    followers: number;
};

/**
 * A point, in degrees.
 */
export type LocationRes = {

    /**
     * Latitude, from -90 to 90.
     */
    lat: number;

    /**
     * Longitude, from -180 to 180.
     */
    lng: number;
};

/**
 * Display-only extras of a venue, as this app saves them from Photon. The backend keeps any JSON
 * object of at most 1 KB, so every field may be missing.
 */
export type VenueMeta = {

    /**
     * Its OpenStreetMap id.
     */
    osmId?: number;

    /**
     * City it's in, `null` when Photon doesn't know it.
     */
    city?: string | null;

    /**
     * Country it's in, `null` when Photon doesn't know it.
     */
    country?: string | null;
};

/**
 * The place where a date takes place, stored with the date itself.
 */
export type VenueRes = {

    /**
     * Name of the place.
     */
    name: string;

    /**
     * Where it is, `null` for a custom venue (typed by the artist): no map, never near a point.
     */
    location: LocationRes | null;

    /**
     * Extras saved with it, `null` if none.
     */
    meta: VenueMeta | null;
};

/**
 * A post announcing one date (a single) or several (a tour).
 */
export type PostRes = {

    /**
     * Id of the post.
     */
    id: number;

    /**
     * Title of the post.
     */
    title: string;

    /**
     * Text of the post, or `null` if there is none.
     */
    description: string | null;

    /**
     * URL of the banner picture, or `null` if there is none.
     */
    bannerUrl: string | null;

    /**
     * Hex color, e.g. `#8c5a2b`.
     */
    themeColor: string;

    /**
     * One of `GENRES`, or `null`.
     */
    genre: string | null;

    /**
     * Minimum recommended age, 0 to 99, or `null`.
     */
    ageRating: number | null;

    /**
     * Whether users can comment on it.
     */
    commentsEnabled: boolean;

    /**
     * Username of the artist that created it.
     */
    owner: string;

    /**
     * When it was created.
     */
    creationDate: string;

    /**
     * Usernames of the mentioned artists, sorted.
     */
    mentions: string[];

    /**
     * Ids of its dates, by start time. Each one is read by `API.getDate`, all of them by `API.listPostDates`.
     */
    dates: number[];

    /**
     * Number of likes, listed by `API.getLikes`.
     */
    likes: number;

    /**
     * Number of comments that reply to none, listed by `API.listPostComments`.
     */
    comments: number;

    /**
     * Whether the logged user likes it. Always `false` when logged out.
     */
    liked: boolean;
};

/**
 * A date (concert) of a post.
 */
export type DateRes = {

    /**
     * Id of the date.
     */
    id: number;

    /**
     * Id of its post.
     */
    post: number;

    /**
     * Where it takes place.
     */
    venue: VenueRes;

    /**
     * Local time of the venue, without time zone, e.g. `2024-07-30T21:00:00`.
     */
    startTime: string;

    /**
     * When it ends, in the same format, or `null` if not set.
     */
    endTime: string | null;

    /**
     * Cheapest ticket, or `null` if not set.
     */
    minPrice: number | null;

    /**
     * Most expensive ticket, or `null` if not set.
     */
    maxPrice: number | null;

    /**
     * Where to buy tickets, or `null` if not set.
     */
    ticketsUrl: string | null;
};

/**
 * A comment on a post, or a reply to another comment.
 */
export type CommentRes = {

    /**
     * Id of the comment.
     */
    id: number;

    /**
     * Text of the comment.
     */
    content: string;

    /**
     * Username of who wrote it.
     */
    author: string;

    /**
     * Id of the commented post.
     */
    post: number;

    /**
     * Id of the comment it replies to, or `null`.
     */
    parent: number | null;

    /**
     * When it was written.
     */
    creationDate: string;

    /**
     * Number of replies, listed by `API.listReplies`.
     */
    replies: number;

    /**
     * Whether who wrote it is an artist.
     */
    authorIsArtist: boolean;
};

/** Kinds of things users can report. */
export type TargetType = "user" | "post" | "comment" | "date";

/** What a report is about: a single key, the kind of thing reported. */
export type ReportTarget =
    | {

        /** Username of the reported user. */
        user: string;
    }
    | {

        /** Id of the reported post. */
        post: number;
    }
    | {

        /** Id of the reported comment. */
        comment: number;
    }
    | {

        /** Id of the reported date. */
        date: number;
    };

/**
 * A report made to the admins.
 */
export type ReportRes = {

    /**
     * Id of the report.
     */
    id: number;

    /**
     * Username of who made it.
     */
    reporter: string;

    /**
     * Why it was reported.
     */
    reason: string;

    /**
     * When it was made.
     */
    creationDate: string;

    /**
     * What was reported.
     */
    target: ReportTarget;
};

/**
 * A user that has been to a date, and its rating.
 */
export type BeenRes = {

    /**
     * Username of the user.
     */
    username: string;

    /**
     * 1 to 5, or `null` if not rated.
     */
    rating: number | null;
};

// ---- Shared by several endpoints ----

/**
 * One page of a list: its items under `Key`, how many there are counting every page, and the
 * cursor of the next page.
 */
export type Page<Key extends string, Item, Cursor> = {

    /**
     * Items of the page, under the key the endpoint uses.
     */
    [K in Key]: Item[];
} & Count & {

    /** Cursor of the next page, for `PageQuery.after`, or `null` on the last page. */
    nextCursor: Cursor | null;
};

/**
 * How many items a list has. Lists only their owner sees give just this to everyone else.
 */
export type Count = {

    /**
     * How many there are, counting every page.
     */
    total: number;
};

/**
 * Average rating of a date, in both answers of `API.listBeens`.
 */
export type AvgRating = {

    /**
     * Average of every rating given, or `null` if nobody rated it.
     */
    avgRating: number | null;
};

/**
 * Query parameters of every list.
 */
export type PageQuery<Cursor> = {

    /**
     * Items per page, 1 to 100. Default 20.
     */
    limit?: number;

    /**
     * The `nextCursor` of the previous page. Without it, the first page is returned.
     */
    after?: Cursor;
};

/**
 * Query parameter of the lists of relations (follows, likes), whose records can say when each one started.
 */
export type TimestampsQuery = {

    /**
     * Also gives when each relation started, under the field of the list (e.g. `followedAt`). Default `false`.
     */
    includeTimestamps?: boolean;
};

/**
 * A record of a list of relations, with when the relation started under `Field` (e.g. `followedAt`), as an
 * ISO date. It's only there when asked for with `TimestampsQuery.includeTimestamps`.
 */
export type Timestamped<Item, Field extends string> = Item & { [K in Field]?: string };

/** A point as a query parameter: `lat,lng` in degrees, e.g. `40.4168,-3.7038`. */
export type Coordinates = `${number},${number}`;

/** A day as a query parameter: `YYYY-MM-DD`. */
export type Day = string;

/**
 * Body of every report.
 */
export type ReportBody = {

    /**
     * Why it's reported, 1 to 1000 characters.
     */
    reason: string;
};

/**
 * Response of every report.
 */
export type ReportResponse = {

    /**
     * The new report.
     */
    report: ReportRes;
};

// ---- Users ----

/**
 * Body of `API.signUp`.
 */
export type SignUpBody = {

    /**
     * 3 to 30 lowercase letters, digits or underscores.
     */
    username: string;

    /**
     * Up to 60 characters.
     */
    name: string;

    /**
     * Up to 512 characters, or `null` (the default) for none.
     */
    avatarUrl?: string | null;

    /**
     * Exactly 3 different genres of `GENRES`, the user's favorites. They start
     * its recommendations, see `API.getFeed`.
     */
    genres: string[];
};

/**
 * Response of `API.signUp`.
 */
export type SignUpResponse = {

    /**
     * Public profile of the new user.
     */
    user: UserRes;
};

/**
 * The settings anyone can see of a user, only the ones it saved. They say what its profile shows.
 */
export type PublicSettingsRes = {

    /**
     * Whether others see the artists it follows.
     */
    showFollowing?: boolean;

    /**
     * Whether others see the posts it likes.
     */
    showLikedPosts?: boolean;
};

/**
 * Response of `API.getUser`.
 */
export type GetUserResponse = {

    /**
     * Public profile of the user and its public settings. Admins also get its moderation flags.
     */
    user: (UserRes | ModeratedUserRes) & { settings: PublicSettingsRes };
};

/**
 * Response of `API.getMyProfile`.
 */
export type GetMyProfileResponse = {

    /**
     * Account of the logged user.
     */
    user: AccountRes;
};

/**
 * Body of `API.editMyProfile`. Send at least one field. Missing ones stay as they are.
 */
export type EditMyProfileBody = {

    /**
     * New display name, up to 60 characters.
     */
    name?: string;

    /**
     * New picture URL, up to 512 characters, or `null` to remove it.
     */
    avatarUrl?: string | null;
};

/**
 * Response of `API.editMyProfile`.
 */
export type EditMyProfileResponse = {

    /**
     * Account of the logged user, as saved.
     */
    user: AccountRes;
};

/**
 * Response of `API.getMySettings`.
 */
export type GetMySettingsResponse = {

    /**
     * All the settings of the logged user, `{}` by default.
     */
    settings: Record<string, unknown>;
};

/**
 * Body of `API.editMySettings`: only the settings to change, at least one. Each key replaces
 * the stored one as a whole (its value isn't merged), or is added, and the rest are kept.
 */
export type EditMySettingsBody = Record<string, unknown>;

/**
 * Response of `API.editMySettings`.
 */
export type EditMySettingsResponse = {

    /**
     * All the settings of the logged user, as saved.
     */
    settings: Record<string, unknown>;
};

/** Query of `API.listUsers`. */
export type ListUsersQuery = PageQuery<string> & {

    /** Text the username or the name must contain, ignoring case. */
    q?: string;

    /** Only banned users (`true`) or only the rest (`false`). Non-admins never see banned users. */
    banned?: boolean;

    /** Only users with a pending artist request (`true`) or only the rest (`false`). Admins only. */
    pending_request?: boolean;
};

/** Response of `API.listUsers`. Admins also get the moderation flags. */
export type ListUsersResponse = Page<"users", UserRes | ModeratedUserRes, string>;

/**
 * Response of `API.checkUsername`.
 */
export type CheckUsernameResponse = {

    /**
     * Whether nobody has the username, banned users included.
     */
    available: boolean;
};

// ---- Moderation ----

/**
 * Response of `API.checkBan`.
 */
export type CheckBanResponse = {

    /**
     * Whether the user is banned.
     */
    isBanned: boolean;
};

/**
 * Response of `API.checkAdmin`.
 */
export type CheckAdminResponse = {

    /**
     * Whether the user is an admin.
     */
    isAdmin: boolean;
};

// ---- Artist requests ----

/**
 * Response of `API.getMyArtistRequest`.
 */
export type GetMyArtistRequestResponse = {

    /**
     * Artist request of the logged user.
     */
    artistRequest: ArtistRequestRes;
};

/**
 * Response of `API.getArtistRequest`.
 */
export type GetArtistRequestResponse = {

    /**
     * Artist request of the user.
     */
    artistRequest: ArtistRequestRes;
};

/**
 * Response of `API.acceptArtistRequest`.
 */
export type AcceptArtistRequestResponse = {

    /**
     * The new, empty artist profile.
     */
    artist: ArtistRes;
};

// ---- Artists ----

/**
 * Response of `API.getArtist`.
 */
export type GetArtistResponse = {

    /**
     * Artist profile of the user.
     */
    artist: ArtistRes;
};

/**
 * Response of `API.getMyArtistProfile`.
 */
export type GetMyArtistProfileResponse = {

    /**
     * Artist profile of the logged user.
     */
    artist: ArtistRes;
};

/**
 * Body of `API.editMyArtistProfile`. Send at least one field. Missing ones stay as they are.
 */
export type EditMyArtistProfileBody = {

    /**
     * New biography, or `null` to remove it.
     */
    biography?: string | null;

    /**
     * New city, or `null` to remove it.
     */
    city?: string | null;
};

/**
 * Response of `API.editMyArtistProfile`.
 */
export type EditMyArtistProfileResponse = {

    /**
     * Artist profile of the logged user, as saved.
     */
    artist: ArtistRes;
};

/** Query of `API.listArtists`. */
export type ListArtistsQuery = PageQuery<string> & {

    /** Text the username or the name must contain, ignoring case. */
    q?: string;

    /** Only banned artists (`true`) or only the rest (`false`). Non-admins never see banned artists. */
    banned?: boolean;
};

/** Response of `API.listArtists`. */
export type ListArtistsResponse = Page<"artists", ArtistRes, string>;

// ---- Follows ----

/** Query of `API.listMyFollowing`. */
export type ListMyFollowingQuery = PageQuery<string> & TimestampsQuery;

/** Response of `API.listMyFollowing`: each artist as its public user profile, and when it was followed if asked for. */
export type ListMyFollowingResponse = Page<"following", Timestamped<UserRes, "followedAt">, string>;

/** Query of `API.listFollowing`. */
export type ListFollowingQuery = PageQuery<string> & TimestampsQuery;

/** Response of `API.listFollowing`: each artist as its public user profile, and when it was followed if asked for. */
export type ListFollowingResponse = Page<"following", Timestamped<UserRes, "followedAt">, string>;

/**
 * Response of `API.checkFollow`.
 */
export type CheckFollowResponse = {

    /**
     * Whether the logged user follows the artist.
     */
    following: boolean;
};

/** Query of `API.listMyFollowers`. */
export type ListMyFollowersQuery = PageQuery<string> & TimestampsQuery;

/** Response of `API.listMyFollowers`: each follower as its public user profile, and when it followed if asked for. */
export type ListMyFollowersResponse = Page<"followers", Timestamped<UserRes, "followedAt">, string>;

// ---- Blocks ----

/** Query of `API.listMyBlocked`. */
export type ListMyBlockedQuery = PageQuery<string> & TimestampsQuery;

/** Response of `API.listMyBlocked`: each blocked user as its public user profile, and when it was blocked if asked for. */
export type ListMyBlockedResponse = Page<"blocked", Timestamped<UserRes, "blockedAt">, string>;

/**
 * Response of `API.checkBlock`.
 */
export type CheckBlockResponse = {

    /**
     * Whether the logged user blocks the user.
     */
    blocked: boolean;
};

// ---- Posts ----

/** Query of `API.listPosts`. */
export type ListPostsQuery = PageQuery<number> & {

    /** Only posts created by, or mentioning, one of these usernames. */
    artists?: string[];

    /** Only posts with one of these genres, see `GENRES`. */
    genres?: string[];

    /** `tour`: several dates. `single`: one. */
    type?: "tour" | "single";

    /** Only posts without age rating, or up to this one. */
    max_age_rating?: number;

    /** Only posts created this day (UTC) or later. */
    created_after?: Day;

    /** Only posts created this day (UTC) or earlier. */
    created_before?: Day;

    // The filters below are met by the same date of the post, all of them together

    /** Only posts with a date near this point. Send it with `max_distance`. */
    location?: Coordinates;

    /** How far from `location`, in meters. Send it with `location`. */
    max_distance?: number;

    /** Only posts with a date starting this day or later, local time of the venue. */
    starts_after?: Day;

    /** Only posts with a date starting this day or earlier, local time of the venue. */
    starts_before?: Day;

    /** Only posts with a date whose most expensive ticket costs at least this. */
    min_price?: number;

    /** Only posts with a date whose cheapest ticket costs at most this. */
    max_price?: number;
};

/** Response of `API.listPosts`. */
export type ListPostsResponse = Page<"posts", PostRes, number>;

/**
 * The venue of a date of a new post, in `CreatePostDateBody`.
 */
export type CreateVenueBody = {

    /**
     * Name of the place, up to 200 characters.
     */
    name: string;

    /**
     * `lat` from -90 to 90, `lng` from -180 to 180, or `null` (the default) for a custom venue.
     */
    location?: LocationRes | null;

    /**
     * A JSON object of at most 1 KB, or `null` (the default).
     */
    meta?: VenueMeta | null;
};

/**
 * A date of a new post, in `CreatePostBody`.
 */
export type CreatePostDateBody = {

    /**
     * Where it takes place: `name` up to 200 characters, `location` and `meta` (up to 1 KB) optional.
     */
    venue: CreateVenueBody;

    /**
     * `YYYY-MM-DDTHH:MM[:SS]`, local time of the venue.
     */
    startTime: string;

    /**
     * Same format, not before `startTime`, or `null`.
     */
    endTime?: string | null;

    /**
     * 0 to 32767, or `null`.
     */
    minPrice?: number | null;

    /**
     * 0 to 32767, not below `minPrice`, or `null`.
     */
    maxPrice?: number | null;

    /**
     * Up to 512 characters, or `null`.
     */
    ticketsUrl?: string | null;
};

/**
 * Body of `API.createPost`.
 */
export type CreatePostBody = {

    /**
     * Title of the post.
     */
    title: string;

    /**
     * Hex color, e.g. `#8c5a2b`.
     */
    themeColor: string;

    /**
     * 1 to 100. They can't be changed later.
     */
    dates: CreatePostDateBody[];

    /**
     * Text of the post, or `null` (the default).
     */
    description?: string | null;

    /**
     * Up to 512 characters, or `null`.
     */
    bannerUrl?: string | null;

    /**
     * One of `GENRES`, saved as sent, or `null`.
     */
    genre?: string | null;

    /**
     * 0 to 99, or `null`.
     */
    ageRating?: number | null;

    /**
     * Default `true`.
     */
    commentsEnabled?: boolean;

    /**
     * Usernames of up to 20 artists, not including yourself.
     */
    mentions?: string[];
};

/**
 * Response of `API.createPost`.
 */
export type CreatePostResponse = {

    /**
     * The new post.
     */
    post: PostRes;
};

/**
 * Response of `API.getPost`.
 */
export type GetPostResponse = {

    /**
     * The post.
     */
    post: PostRes;
};

// ---- Dates ----

/** Query of `API.listDates`. */
export type ListDatesQuery = PageQuery<number> & {

    /** Point to search around. Send it with `max_distance`. */
    location?: Coordinates;

    /** How far from `location`, in meters. Send it with `location`. */
    max_distance?: number;

    /** Only dates starting this day or later, local time of the venue. */
    starts_after?: Day;

    /** Only dates starting this day or earlier, local time of the venue. */
    starts_before?: Day;
};

/** Response of `API.listDates`. */
export type ListDatesResponse = Page<"dates", DateRes, number>;

/**
 * Response of `API.getDate`.
 */
export type GetDateResponse = {

    /**
     * The date.
     */
    date: DateRes;
};

/** Query of `API.listPostDates`. */
export type ListPostDatesQuery = PageQuery<number>;

/** Response of `API.listPostDates`. */
export type ListPostDatesResponse = Page<"dates", DateRes, number>;

// ---- Likes ----

/**
 * Response of `API.checkLike`.
 */
export type CheckLikeResponse = {

    /**
     * Whether the logged user likes the post.
     */
    liked: boolean;
};

/** Query of `API.getLikes`. Only used for the artist of the post. */
export type GetLikesQuery = PageQuery<string> & TimestampsQuery;

/**
 * Response of `API.getLikes`: the artist of the post gets a page of who likes it (and when, if asked for),
 * anyone else only how many.
 */
export type GetLikesResponse = Page<"likes", Timestamped<UserRes, "likedAt">, string> | Count;

/** Query of `API.listMyLikedPosts`. */
export type ListMyLikedPostsQuery = PageQuery<number> & TimestampsQuery;

/** Response of `API.listMyLikedPosts`: `liked` is `true` in every post, and `likedAt` says when if asked for. */
export type ListMyLikedPostsResponse = Page<"posts", Timestamped<PostRes, "likedAt">, number>;

/** Query of `API.listLikedPosts`. */
export type ListLikedPostsQuery = PageQuery<number> & TimestampsQuery;

/**
 * Response of `API.listLikedPosts`: `liked` tells whether the logged user (not the listed one) likes each post,
 * and `likedAt` when the listed one liked it, if asked for.
 */
export type ListLikedPostsResponse = Page<"posts", Timestamped<PostRes, "likedAt">, number>;

// ---- Comments ----

/**
 * Body of `API.commentOnPost`.
 */
export type CommentOnPostBody = {

    /**
     * 1 to 2000 characters.
     */
    content: string;

    /**
     * Id of a comment of the same post to reply to, or `null` (the default).
     */
    parent?: number | null;
};

/**
 * Response of `API.commentOnPost`.
 */
export type CommentOnPostResponse = {

    /**
     * The new comment.
     */
    comment: CommentRes;
};

/** Query of `API.listPostComments`. */
export type ListPostCommentsQuery = PageQuery<number>;

/** Response of `API.listPostComments`: only the comments that reply to none. */
export type ListPostCommentsResponse = Page<"comments", CommentRes, number>;

/**
 * Response of `API.getComment`.
 */
export type GetCommentResponse = {

    /**
     * The comment.
     */
    comment: CommentRes;
};

/** Query of `API.listReplies`. */
export type ListRepliesQuery = PageQuery<number>;

/** Response of `API.listReplies`. */
export type ListRepliesResponse = Page<"replies", CommentRes, number>;

/** Query of `API.listMyComments`. */
export type ListMyCommentsQuery = PageQuery<number>;

/** Response of `API.listMyComments`: the comments of the logged user, replies included, oldest first. */
export type ListMyCommentsResponse = Page<"comments", CommentRes, number>;

// ---- Been and wanna go ----

/**
 * Response of `API.checkBeen`.
 */
export type CheckBeenResponse = {

    /**
     * Whether the logged user marked the date as been.
     */
    been: boolean;

    /**
     * 1 to 5, or `null` if not rated (or not been).
     */
    rating: number | null;
};

/**
 * Body of `API.markBeen`.
 */
export type MarkBeenBody = {

    /**
     * 1 to 5, or `null` (the default) to not rate it.
     */
    rating?: number | null;
};

/**
 * Response of `API.checkWannaGo`.
 */
export type CheckWannaGoResponse = {

    /**
     * Whether the logged user wants to go to the date.
     */
    wannago: boolean;
};

/** Query of `API.listBeens`. Only used for the artist of the post. */
export type ListBeensQuery = PageQuery<string>;

/**
 * Response of `API.listBeens`: the artist of the post gets a page of who has been and their
 * ratings, anyone else only how many. Both get the average rating.
 */
export type ListBeensResponse = (Page<"beens", BeenRes, string> | Count) & AvgRating;

/** Query of `API.listWannaGos`. Only used for the artist of the post. */
export type ListWannaGosQuery = PageQuery<string>;

/** Response of `API.listWannaGos`: the artist of the post gets a page of usernames, anyone else only how many. */
export type ListWannaGosResponse = Page<"wannagos", string, string> | Count;

/** Query of `API.listMyBeens`. */
export type ListMyBeensQuery = PageQuery<number>;

/** Response of `API.listMyBeens`: the dates the logged user has been to, each with its rating (1 to 5, or `null`). */
export type ListMyBeensResponse = Page<"dates", DateRes & { rating: number | null }, number>;

/** Query of `API.listMyWannaGos`. */
export type ListMyWannaGosQuery = PageQuery<number>;

/** Response of `API.listMyWannaGos`: the dates the logged user wants to go to, each with when it was marked. */
export type ListMyWannaGosResponse = Page<"dates", DateRes & { markedAt: string }, number>;

// ---- Reports ----

/** Body of `API.reportUser`. */
export type ReportUserBody = ReportBody;

/** Response of `API.reportUser`. */
export type ReportUserResponse = ReportResponse;

/** Body of `API.reportPost`. */
export type ReportPostBody = ReportBody;

/** Response of `API.reportPost`. */
export type ReportPostResponse = ReportResponse;

/** Body of `API.reportComment`. */
export type ReportCommentBody = ReportBody;

/** Response of `API.reportComment`. */
export type ReportCommentResponse = ReportResponse;

/** Body of `API.reportDate`. */
export type ReportDateBody = ReportBody;

/** Response of `API.reportDate`. */
export type ReportDateResponse = ReportResponse;

/** Query of `API.listReports`. */
export type ListReportsQuery = PageQuery<number> & {

    /** Only reports of this kind of target. */
    type?: TargetType;

    /** Only reports of this target: a username for `user`, an id for the rest. Send it with `type`. */
    target_id?: string | number;
};

/** Response of `API.listReports`. */
export type ListReportsResponse = Page<"reports", ReportRes, number>;

// ---- Search ----

/**
 * A result of `API.search`: what it is, and the thing found, as the other endpoints give it.
 * Artists come as users too: their artist profile is read by `API.getArtist`.
 */
export type SearchResult =
    | { type: "user" | "artist"; user: UserRes }
    | { type: "post"; post: PostRes }
    | { type: "date"; date: DateRes };

/** Query of `API.search`. */
export type SearchQuery = PageQuery<number> & {

    /** Text searched, 1 to 100 characters, ignoring case. */
    q: string;

    /** Point to look for upcoming dates around, e.g. where `q` is. Send it with `max_distance`. Without it, no dates. */
    location?: Coordinates;

    /** How far from `location`, in meters. Send it with `location`. */
    max_distance?: number;
};

/** Response of `API.search`. Its cursor is the number of results shown so far. */
export type SearchResponse = Page<"results", SearchResult, number>;

/** Query of `API.getFeed`. */
export type GetFeedQuery = {

    /** Ids of the posts already shown, up to 500. They are left out. */
    seen?: number[];

    /** Posts to draw, 1 to 100 (clamped). Default 20. */
    limit?: number;
};

/**
 * Response of `API.getFeed`: the posts drawn, in order. There are no pages: fewer than `limit`
 * means there are no more to show.
 */
export type GetFeedResponse = { posts: PostRes[] };

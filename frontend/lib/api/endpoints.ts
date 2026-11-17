import { request } from "./request";
import * as T from "./types";

export { ApiError } from "./request";

/** A path parameter, encoded to go in the URL. */
const param = (value: string | number) => encodeURIComponent(value);

/**
 * The backend API: one method per endpoint, in the order of `backend/API_REFERENCE.md`, which
 * explains each one and its response codes. Each returns the response body as the API sends it,
 * or nothing for the endpoints that answer 204.
 *
 * 🔑 needs a session, 🛡️ needs an admin's session: without one they throw a 401 `ApiError`
 * without sending anything. The rest are public, and some send the session if there is one, so
 * admins see more.
 *
 * Static only: it keeps no state.
 * @throws {ApiError} every method, when the backend answers with an error.
 */
export class API {

    private constructor() { }

    // ---- Users ----

    /** `POST /api/users` 🔑: creates the profile of the logged user, right after signing up. */
    static signUp(body: T.SignUpBody) {
        return request<T.SignUpResponse>("POST", "/users", { auth: "required", body });
    }

    /** `GET /api/users/:username`: public profile of a user. */
    static getUser(username: string) {
        return request<T.GetUserResponse>("GET", `/users/${param(username)}`, { auth: "optional" });
    }

    /** `GET /api/users/me` 🔑: account of the logged user. */
    static getMyProfile() {
        return request<T.GetMyProfileResponse>("GET", "/users/me", { auth: "required" });
    }

    /** `PATCH /api/users/me` 🔑: changes the name and/or avatar of the logged user. */
    static editMyProfile(body: T.EditMyProfileBody) {
        return request<T.EditMyProfileResponse>("PATCH", "/users/me", { auth: "required", body });
    }

    /** `GET /api/users/me/settings` 🔑: all the settings of the logged user. */
    static getMySettings() {
        return request<T.GetMySettingsResponse>("GET", "/users/me/settings", { auth: "required" });
    }

    /** `PATCH /api/users/me/settings` 🔑: changes only the settings sent of the logged user, keeping the rest. */
    static editMySettings(body: T.EditMySettingsBody) {
        return request<T.EditMySettingsResponse>("PATCH", "/users/me/settings", { auth: "required", body });
    }

    /** `DELETE /api/users/me` 🔑: deletes the logged user's profile, everything that depends on it, their pictures and their login account. */
    static deleteMyProfile() {
        return request<void>("DELETE", "/users/me", { auth: "required" });
    }

    /** `GET /api/users`: one page of users, sorted by username. */
    static listUsers(query: T.ListUsersQuery = {}) {
        return request<T.ListUsersResponse>("GET", "/users", { auth: "optional", query });
    }

    /** `GET /api/users/:username/username-available`: whether a username can be used to sign up. */
    static checkUsername(username: string) {
        return request<T.CheckUsernameResponse>("GET", `/users/${param(username)}/username-available`);
    }

    // ---- Moderation ----

    /** `GET /api/users/:username/ban` 🛡️: whether a user is banned. */
    static checkBan(username: string) {
        return request<T.CheckBanResponse>("GET", `/users/${param(username)}/ban`, { auth: "required" });
    }

    /** `POST /api/users/:username/ban` 🛡️: bans a user. */
    static banUser(username: string) {
        return request<void>("POST", `/users/${param(username)}/ban`, { auth: "required" });
    }

    /** `DELETE /api/users/:username/ban` 🛡️: removes the ban of a user. */
    static unbanUser(username: string) {
        return request<void>("DELETE", `/users/${param(username)}/ban`, { auth: "required" });
    }

    /** `GET /api/users/:username/admin` 🛡️: whether a user is an admin. */
    static checkAdmin(username: string) {
        return request<T.CheckAdminResponse>("GET", `/users/${param(username)}/admin`, { auth: "required" });
    }

    /** `POST /api/users/:username/admin` 🛡️: gives the admin role to a user. */
    static makeAdmin(username: string) {
        return request<void>("POST", `/users/${param(username)}/admin`, { auth: "required" });
    }

    /** `DELETE /api/users/:username/admin` 🛡️: removes the admin role of a user. */
    static removeAdmin(username: string) {
        return request<void>("DELETE", `/users/${param(username)}/admin`, { auth: "required" });
    }

    // ---- Artist requests ----

    /** `GET /api/users/me/artist-request` 🔑: artist request of the logged user. */
    static getMyArtistRequest() {
        return request<T.GetMyArtistRequestResponse>("GET", "/users/me/artist-request", { auth: "required" });
    }

    /** `POST /api/users/me/artist-request` 🔑: makes a pending artist request for the logged user. */
    static askToBeArtist() {
        return request<void>("POST", "/users/me/artist-request", { auth: "required" });
    }

    /** `DELETE /api/users/me/artist-request` 🔑: deletes the logged user's artist request, pending or rejected. */
    static deleteMyArtistRequest() {
        return request<void>("DELETE", "/users/me/artist-request", { auth: "required" });
    }

    /** `GET /api/users/:username/artist-request` 🛡️: artist request of a user. */
    static getArtistRequest(username: string) {
        return request<T.GetArtistRequestResponse>("GET", `/users/${param(username)}/artist-request`, { auth: "required" });
    }

    /** `POST /api/users/:username/artist-request/accept` 🛡️: accepts a pending request, creating an empty artist profile. */
    static acceptArtistRequest(username: string) {
        return request<T.AcceptArtistRequestResponse>("POST", `/users/${param(username)}/artist-request/accept`, { auth: "required" });
    }

    /** `POST /api/users/:username/artist-request/reject` 🛡️: rejects a pending request. */
    static rejectArtistRequest(username: string) {
        return request<void>("POST", `/users/${param(username)}/artist-request/reject`, { auth: "required" });
    }

    // ---- Artists ----

    /** `GET /api/artists/:username`: artist profile of a user. */
    static getArtist(username: string) {
        return request<T.GetArtistResponse>("GET", `/artists/${param(username)}`, { auth: "optional" });
    }

    /** `GET /api/artists/me` 🔑: artist profile of the logged user. */
    static getMyArtistProfile() {
        return request<T.GetMyArtistProfileResponse>("GET", "/artists/me", { auth: "required" });
    }

    /** `PATCH /api/artists/me` 🔑: changes the biography and/or city of the logged user's artist profile. */
    static editMyArtistProfile(body: T.EditMyArtistProfileBody) {
        return request<T.EditMyArtistProfileResponse>("PATCH", "/artists/me", { auth: "required", body });
    }

    /** `GET /api/artists`: one page of artist profiles, sorted by username. */
    static listArtists(query: T.ListArtistsQuery = {}) {
        return request<T.ListArtistsResponse>("GET", "/artists", { auth: "optional", query });
    }

    // ---- Follows ----

    /** `GET /api/users/me/following` 🔑: one page of the artists the logged user follows, sorted by username. */
    static listMyFollowing(query: T.ListMyFollowingQuery = {}) {
        return request<T.ListMyFollowingResponse>("GET", "/users/me/following", { auth: "required", query });
    }

    /** `GET /api/users/:username/following`: one page of the artists a user follows, sorted by username. */
    static listFollowing(username: string, query: T.ListFollowingQuery = {}) {
        return request<T.ListFollowingResponse>("GET", `/users/${param(username)}/following`, { auth: "optional", query });
    }

    /** `GET /api/artists/:username/follow` 🔑: whether the logged user follows an artist. */
    static checkFollow(username: string) {
        return request<T.CheckFollowResponse>("GET", `/artists/${param(username)}/follow`, { auth: "required" });
    }

    /** `POST /api/artists/:username/follow` 🔑: makes the logged user follow an artist. */
    static followArtist(username: string) {
        return request<void>("POST", `/artists/${param(username)}/follow`, { auth: "required" });
    }

    /** `DELETE /api/artists/:username/follow` 🔑: makes the logged user stop following an artist. */
    static unfollowArtist(username: string) {
        return request<void>("DELETE", `/artists/${param(username)}/follow`, { auth: "required" });
    }

    /** `GET /api/artists/me/followers` 🔑: one page of the followers of the logged artist, sorted by username. */
    static listMyFollowers(query: T.ListMyFollowersQuery = {}) {
        return request<T.ListMyFollowersResponse>("GET", "/artists/me/followers", { auth: "required", query });
    }

    // ---- Blocks ----

    /** `GET /api/users/me/blocked` 🔑: one page of the users the logged user blocks, sorted by username. */
    static listMyBlocked(query: T.ListMyBlockedQuery = {}) {
        return request<T.ListMyBlockedResponse>("GET", "/users/me/blocked", { auth: "required", query });
    }

    /** `GET /api/users/:username/block` 🔑: whether the logged user blocks a user. */
    static checkBlock(username: string) {
        return request<T.CheckBlockResponse>("GET", `/users/${param(username)}/block`, { auth: "required" });
    }

    /** `POST /api/users/:username/block` 🔑: makes the logged user block a user. */
    static blockUser(username: string) {
        return request<void>("POST", `/users/${param(username)}/block`, { auth: "required" });
    }

    /** `DELETE /api/users/:username/block` 🔑: makes the logged user unblock a user. */
    static unblockUser(username: string) {
        return request<void>("DELETE", `/users/${param(username)}/block`, { auth: "required" });
    }

    // ---- Posts ----

    /** `GET /api/posts`: one page of posts, newest first. */
    static listPosts(query: T.ListPostsQuery = {}) {
        return request<T.ListPostsResponse>("GET", "/posts", { auth: "optional", query });
    }

    /** `POST /api/posts` 🔑: creates a post of the logged artist, with its dates and mentions. */
    static createPost(body: T.CreatePostBody) {
        return request<T.CreatePostResponse>("POST", "/posts", { auth: "required", body });
    }

    /** `GET /api/posts/:id`: a post. */
    static getPost(id: number) {
        return request<T.GetPostResponse>("GET", `/posts/${param(id)}`, { auth: "optional" });
    }

    /** `DELETE /api/posts/:id` 🔑: deletes a post and everything on it. Its artist or an admin. */
    static deletePost(id: number) {
        return request<void>("DELETE", `/posts/${param(id)}`, { auth: "required" });
    }

    // ---- Dates ----

    /** `GET /api/dates`: one page of the dates of every post, by start time. */
    static listDates(query: T.ListDatesQuery = {}) {
        return request<T.ListDatesResponse>("GET", "/dates", { auth: "optional", query });
    }

    /** `GET /api/dates/:id`: a date. */
    static getDate(id: number) {
        return request<T.GetDateResponse>("GET", `/dates/${param(id)}`, { auth: "optional" });
    }

    /** `GET /api/posts/:id/dates`: one page of the dates of a post, by start time. */
    static listPostDates(postId: number, query: T.ListPostDatesQuery = {}) {
        return request<T.ListPostDatesResponse>("GET", `/posts/${param(postId)}/dates`, { auth: "optional", query });
    }

    // ---- Likes ----

    /** `GET /api/posts/:id/like` 🔑: whether the logged user likes a post. */
    static checkLike(postId: number) {
        return request<T.CheckLikeResponse>("GET", `/posts/${param(postId)}/like`, { auth: "required" });
    }

    /** `POST /api/posts/:id/like` 🔑: makes the logged user like a post. */
    static likePost(postId: number) {
        return request<void>("POST", `/posts/${param(postId)}/like`, { auth: "required" });
    }

    /** `DELETE /api/posts/:id/like` 🔑: makes the logged user stop liking a post. */
    static unlikePost(postId: number) {
        return request<void>("DELETE", `/posts/${param(postId)}/like`, { auth: "required" });
    }

    /** `GET /api/posts/:id/likes`: how many like a post, and who for its artist. */
    static getLikes(postId: number, query: T.GetLikesQuery = {}) {
        return request<T.GetLikesResponse>("GET", `/posts/${param(postId)}/likes`, { auth: "optional", query });
    }

    /** `GET /api/users/me/liked-posts` 🔑: one page of the posts the logged user likes, the latest liked first. */
    static listMyLikedPosts(query: T.ListMyLikedPostsQuery = {}) {
        return request<T.ListMyLikedPostsResponse>("GET", "/users/me/liked-posts", { auth: "required", query });
    }

    /** `GET /api/users/:username/liked-posts`: one page of the posts a user likes, the latest liked first. */
    static listLikedPosts(username: string, query: T.ListLikedPostsQuery = {}) {
        return request<T.ListLikedPostsResponse>("GET", `/users/${param(username)}/liked-posts`, { auth: "optional", query });
    }

    // ---- Comments ----

    /** `POST /api/posts/:id/comments` 🔑: comments on a post, or replies to one of its comments. */
    static commentOnPost(postId: number, body: T.CommentOnPostBody) {
        return request<T.CommentOnPostResponse>("POST", `/posts/${param(postId)}/comments`, { auth: "required", body });
    }

    /** `GET /api/posts/:id/comments`: one page of the comments on a post that reply to none, oldest first. */
    static listPostComments(postId: number, query: T.ListPostCommentsQuery = {}) {
        return request<T.ListPostCommentsResponse>("GET", `/posts/${param(postId)}/comments`, { auth: "optional", query });
    }

    /** `GET /api/comments/:id`: a comment. */
    static getComment(id: number) {
        return request<T.GetCommentResponse>("GET", `/comments/${param(id)}`, { auth: "optional" });
    }

    /** `GET /api/comments/:id/replies`: one page of the replies to a comment, oldest first. */
    static listReplies(commentId: number, query: T.ListRepliesQuery = {}) {
        return request<T.ListRepliesResponse>("GET", `/comments/${param(commentId)}/replies`, { auth: "optional", query });
    }

    /** `GET /api/users/me/comments` 🔑: one page of the comments of the logged user, replies included, oldest first. */
    static listMyComments(query: T.ListMyCommentsQuery = {}) {
        return request<T.ListMyCommentsResponse>("GET", "/users/me/comments", { auth: "required", query });
    }

    /** `DELETE /api/comments/:id` 🔑: deletes a comment and its replies. Its author, the post's artist or an admin. */
    static deleteComment(id: number) {
        return request<void>("DELETE", `/comments/${param(id)}`, { auth: "required" });
    }

    // ---- Been and wanna go ----

    /** `GET /api/dates/:id/been` 🔑: whether the logged user has been to a date, and its rating. */
    static checkBeen(dateId: number) {
        return request<T.CheckBeenResponse>("GET", `/dates/${param(dateId)}/been`, { auth: "required" });
    }

    /** `POST /api/dates/:id/been` 🔑: marks that the logged user has been to a date, optionally rating it. */
    static markBeen(dateId: number, body: T.MarkBeenBody = {}) {
        return request<void>("POST", `/dates/${param(dateId)}/been`, { auth: "required", body });
    }

    /** `DELETE /api/dates/:id/been` 🔑: removes the logged user's been mark on a date, and its rating. */
    static unmarkBeen(dateId: number) {
        return request<void>("DELETE", `/dates/${param(dateId)}/been`, { auth: "required" });
    }

    /** `GET /api/dates/:id/wannago` 🔑: whether the logged user wants to go to a date. */
    static checkWannaGo(dateId: number) {
        return request<T.CheckWannaGoResponse>("GET", `/dates/${param(dateId)}/wannago`, { auth: "required" });
    }

    /** `POST /api/dates/:id/wannago` 🔑: marks that the logged user wants to go to a date. */
    static markWannaGo(dateId: number) {
        return request<void>("POST", `/dates/${param(dateId)}/wannago`, { auth: "required" });
    }

    /** `DELETE /api/dates/:id/wannago` 🔑: removes the logged user's wanna go mark on a date. */
    static unmarkWannaGo(dateId: number) {
        return request<void>("DELETE", `/dates/${param(dateId)}/wannago`, { auth: "required" });
    }

    /** `GET /api/dates/:id/beens`: how many have been to a date and their average rating, and who for the post's artist. */
    static listBeens(dateId: number, query: T.ListBeensQuery = {}) {
        return request<T.ListBeensResponse>("GET", `/dates/${param(dateId)}/beens`, { auth: "optional", query });
    }

    /** `GET /api/dates/:id/wannagos`: how many want to go to a date, and who for the post's artist. */
    static listWannaGos(dateId: number, query: T.ListWannaGosQuery = {}) {
        return request<T.ListWannaGosResponse>("GET", `/dates/${param(dateId)}/wannagos`, { auth: "optional", query });
    }

    /** `GET /api/users/me/beens` 🔑: one page of the dates the logged user has been to, with its ratings. */
    static listMyBeens(query: T.ListMyBeensQuery = {}) {
        return request<T.ListMyBeensResponse>("GET", "/users/me/beens", { auth: "required", query });
    }

    /** `GET /api/users/me/wannagos` 🔑: one page of the dates the logged user wants to go to. */
    static listMyWannaGos(query: T.ListMyWannaGosQuery = {}) {
        return request<T.ListMyWannaGosResponse>("GET", "/users/me/wannagos", { auth: "required", query });
    }

    // ---- Reports ----

    /** `POST /api/users/:username/report` 🔑: reports a user to the admins. */
    static reportUser(username: string, body: T.ReportUserBody) {
        return request<T.ReportUserResponse>("POST", `/users/${param(username)}/report`, { auth: "required", body });
    }

    /** `POST /api/posts/:id/report` 🔑: reports a post to the admins. */
    static reportPost(postId: number, body: T.ReportPostBody) {
        return request<T.ReportPostResponse>("POST", `/posts/${param(postId)}/report`, { auth: "required", body });
    }

    /** `POST /api/comments/:id/report` 🔑: reports a comment to the admins. */
    static reportComment(commentId: number, body: T.ReportCommentBody) {
        return request<T.ReportCommentResponse>("POST", `/comments/${param(commentId)}/report`, { auth: "required", body });
    }

    /** `POST /api/dates/:id/report` 🔑: reports a date to the admins. */
    static reportDate(dateId: number, body: T.ReportDateBody) {
        return request<T.ReportDateResponse>("POST", `/dates/${param(dateId)}/report`, { auth: "required", body });
    }

    /** `GET /api/reports` 🛡️: one page of reports, newest first. */
    static listReports(query: T.ListReportsQuery = {}) {
        return request<T.ListReportsResponse>("GET", "/reports", { auth: "required", query });
    }

    /** `DELETE /api/reports/:id` 🛡️: deletes a resolved report. */
    static deleteReport(id: number) {
        return request<void>("DELETE", `/reports/${param(id)}`, { auth: "required" });
    }

    // ---- Search ----

    /** `GET /api/search`: one page of users, artists, posts and (around a point) dates, the most relevant first. */
    static search(query: T.SearchQuery) {
        return request<T.SearchResponse>("GET", "/search", { auth: "optional", query });
    }

    /** `GET /api/feed`: posts with upcoming dates drawn at random, weighted by what the logged user likes and follows. */
    static getFeed(query: T.GetFeedQuery = {}) {
        return request<T.GetFeedResponse>("GET", "/feed", { auth: "optional", query });
    }
}

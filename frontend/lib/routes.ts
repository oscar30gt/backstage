// Links to the app's pages that are built in more than one place.

/**
 * Concert page of a date. The post is passed along so the page doesn't have to look it up.
 */
export const concertHref = (dateId: number, postId: number) => `/concert/${dateId}?postId=${postId}`;

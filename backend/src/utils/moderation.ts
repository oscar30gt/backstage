// SQL conditions used by the DAO implementations to hide banned users and their content.
// Columns must be qualified with their table name (e.g. "posts.owner"): an unqualified
// "username" would refer to the subquery's users column.


/** The user in the given column is not banned */
export const userNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM users u WHERE u.username = ${column} AND u.is_banned)`;

/** The owner of the post in the given column is not banned */
export const postNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM posts p JOIN users u ON u.username = p.owner
                 WHERE p.id = ${column} AND u.is_banned)`;

/** The owner of the post of the concert in the given column is not banned */
export const concertNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM concerts c JOIN posts p ON p.id = c.post JOIN users u ON u.username = p.owner
                 WHERE c.id = ${column} AND u.is_banned)`;

/** Neither the author of the comment in the given column nor the owner of its post is banned */
export const commentNotBanned = (column: string): string =>
    `NOT EXISTS (SELECT 1 FROM comments c JOIN posts p ON p.id = c.post
                 JOIN users u ON u.username IN (c.author, p.owner)
                 WHERE c.id = ${column} AND u.is_banned)`;

/**
 * Joins the given conditions with AND, or returns TRUE (no filter) if banned users are included.
 * Usage: `WHERE owner = $1 AND ${hideBanned(includeBanned, userNotBanned("posts.owner"))}`
 */
export const hideBanned = (includeBanned: boolean, ...conditions: string[]): string =>
    includeBanned ? "TRUE" : conditions.join(" AND ");

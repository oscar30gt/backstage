// /api/users/me/beens — the dates the user making the request has been to, with its ratings.
// To mark and unmark one, see /api/dates/:id/been.
// Requires authentication (meRouter), and rejects banned users when it reads them (see findMe).

import type { RequestHandler } from "express";
import { Database } from "../../../lib/database.ts";
import { BeenDAO } from "../../../tables/been.ts";
import { ConcertDAO } from "../../../tables/concerts.ts";
import { toDateRes } from "../../dates/helpers.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";
import { findMe } from "../helpers.ts";

/**
 * Dates the user has been to, sorted by id, one page at a time (limit, after), each with its rating (null if not rated).
 * total counts them all. Those of the posts of banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    const [page, dates, total] = await Database.transaction(async db => {
        const me = await findMe(db, res.locals.userId);
        // One mark more than asked tells whether there is a next page
        const page = toPage(await BeenDAO.searchByUser(db, { username: me.username, limit: pageSize + 1, after: afterId }), pageSize, "concert");
        const dates = await ConcertDAO.findAllById(db, page.rows.map(mark => mark.concert), me.username);
        return [page, dates, await BeenDAO.countByUser(db, me.username)] as const;
    });

    const byId = new Map(dates.map(date => [date.id, date]));
    res.json({
        dates: page.rows.flatMap(mark => {
            const date = byId.get(mark.concert);
            return date ? [{ ...toDateRes(date), rating: mark.rating }] : [];
        }),
        total,
        nextCursor: page.nextCursor,
    });
};

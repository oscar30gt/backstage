// /api/users/me/wannagos — the dates the user making the request wants to go to.
// To mark and unmark one, see /api/dates/:id/wannago.
// Requires authentication (meRouter).

import type { RequestHandler } from "express";
import { Database } from "../../../persistence/database.ts";
import { ConcertDAO } from "../../../persistence/tables/concerts.ts";
import { WannaGoDAO } from "../../../persistence/tables/wanna_go.ts";
import { toDateRes } from "../../dates/helpers.ts";
import { parseAfterId, parseLimit, readQuery, toPage } from "../../pagination.ts";

/**
 * Dates the user wants to go to, sorted by id, one page at a time (limit, after), each with when it was marked.
 * total counts them all. Those of the posts of banned artists are hidden.
 */
export const GET: RequestHandler = async (req, res) => {
    const { limit, after } = readQuery(req.query, "limit", "after");
    const pageSize = parseLimit(limit);
    const afterId = parseAfterId(after);

    const me: string = res.locals.username;

    const [page, dates, total] = await Database.transaction(async t => {
        // One mark more than asked tells whether there is a next page
        const page = toPage(await WannaGoDAO.searchByUser(t, { username: me, limit: pageSize + 1, after: afterId }), pageSize, "concert");
        const dates = await ConcertDAO.findAllById(t, page.rows.map(mark => mark.concert), me);
        return [page, dates, await WannaGoDAO.countByUser(t, me)] as const;
    });

    const byId = new Map(dates.map(date => [date.id, date]));
    res.json({
        dates: page.rows.flatMap(mark => {
            const date = byId.get(mark.concert);
            return date ? [{ ...toDateRes(date), markedAt: mark.creationDate }] : [];
        }),
        total,
        nextCursor: page.nextCursor,
    });
};

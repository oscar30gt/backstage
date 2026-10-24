// /api/users/:username — the public profile of a user.

import type { RequestHandler } from "express";
import { Database } from "../../lib/database.ts";
import { HttpError, NOT_FOUND_404 } from "../../middleware/errors.ts";
import { UserDAO } from "../../tables/users.ts";
import { toProfile } from "./_index.ts";

/** GET — the public profile of a user, even if banned */
export const GET: RequestHandler<{ username: string }> = async (req, res) => {
    const user = await Database.asUser(res.locals.userId, db => 
        UserDAO.findByUsername(db, req.params.username, true)
    );
    if (!user) throw new HttpError(NOT_FOUND_404, "User not found");
    res.json({ user: toProfile(user) });
};

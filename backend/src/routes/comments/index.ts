// /api/comments — comments, by id. Comments are written under their post (/api/posts/:id/comments).
// Its router mounts every route under /api/comments.

import { Router } from "express";
import { optionalAuth, requireAuth } from "../../middleware/auth.ts";
import * as id from "./id/index.ts";
import * as replies from "./id/replies.ts";
import * as report from "./id/report.ts";


// -------- Router -----------------------------------------------------------------------


export const commentsRouter = Router();

commentsRouter.route("/:id")
    .get(optionalAuth, id.GET)
    .delete(requireAuth, id.DELETE);

commentsRouter.route("/:id/replies")
    .get(optionalAuth, replies.GET);

commentsRouter.route("/:id/report")
    .post(requireAuth, report.POST);

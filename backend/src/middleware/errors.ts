import type { ErrorRequestHandler } from "express";
import { DuplicateError } from "../lib/daoError.ts";

/** Maps the errors thrown by the routes to HTTP responses */
export const errorHandler: ErrorRequestHandler = (e, req, res, next) => {
    if (e instanceof DuplicateError) {
        res.status(409).json({ error: e.message });
    } else if (e?.code === "42501") {   // row level security denied the write
        console.log("Denied by RLS:", e.message);
        res.status(403).json({ error: "Not allowed" });
    } else if (e?.code === "22P02") {   // malformed value, e.g. authId is not a uuid
        res.status(400).json({ error: "Invalid value" });
    } else {
        console.error(e);
        res.status(500).json({ error: "Internal error" });
    }
};

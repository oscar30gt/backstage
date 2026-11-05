// Local entry point of the API: starts the Express app on port 3000.
// Run it with
//     pnpm dev
//
// It is only for development. On Vercel the app is served from app.ts,
// which exports the app without listening, so this file is never used there.

import express from "express";
import app from "./app.ts";

// Outer app so the logger runs before the routes and the 404 handler of `app`.
const dev = express();

dev.use((req, _, next) => {
    console.log(`Request: ${req.method} ${req.url}`);
    next();
});

dev.use(app);

dev.listen(3000, () => console.log("API running on http://localhost:3000"));
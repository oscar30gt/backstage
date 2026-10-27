// Local entry point of the API: starts the Express app on port 3000.
// Run it with
//     pnpm dev
//
// It is only for development. On Vercel the app is served from app.ts,
// which exports the app without listening, so this file is never used there.

import app from "./app.ts";

app.listen(3000, () => console.log("API running on http://localhost:3000"));
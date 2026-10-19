// Example script using the database connection pool.
// Run it with
//     pnpm/npm main
//
// This script acesses as a certain user and tries to modify its name.
// It will fail if the logged user is not the owner of the account.

import { Database } from "./database.ts";

const OSCAR  = "00000000-0000-0000-0000-000000000001";
const HUGO  = "00000000-0000-0000-0000-000000000002";
const MARCO = "00000000-0000-0000-0000-000000000003"; 

// Should work: Hugo edits his own post
const ok = await Database.asUser(HUGO, async (db: Database) => {
    return db.exec("UPDATE posts SET theme_color = '#ff0000' WHERE owner = $1", ["hugo"]);
});
console.log("hugo:", ok);     // > 0 (2 according to the seed data)

// Should not: Marco edits Hugo's post
const denied = await Database.asUser(MARCO, async (db: Database) => {
    return db.exec("UPDATE posts SET theme_color = '#00ff00' WHERE owner = $1", ["hugo"]);
});
console.log("marco:", denied);   // 0

// Should not: anonymous edits Hugo's post
const anon = await Database.asAnonymous(async (db: Database) => {
    return db.exec("UPDATE posts SET theme_color = '#0000ff' WHERE owner = $1", ["hugo"]);
});
console.log("anon:", anon);     // 0
import { DatabaseSync } from "node:sqlite";
export const db = new DatabaseSync("mailguard.db");
db.exec(`CREATE TABLE IF NOT EXISTS flagged_emails(
 id INTEGER PRIMARY KEY,
 address TEXT NOT NULL UNIQUE,
 verdict TEXT NOT NULL CHECK(verdict IN ('suspicious','fake')),
 reasons TEXT NOT NULL,
 times_seen INTEGER NOT NULL DEFAULT 1,
 flagged_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`);
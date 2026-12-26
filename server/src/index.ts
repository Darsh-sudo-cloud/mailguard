import express from "express";
import { analyze, TRUSTED } from "./checks.js";
import { draft } from "./draft.js";
import { db } from "./db.js";
import { investigate } from "./agent.js";

db.exec("CREATE TABLE IF NOT EXISTS trusted(domain TEXT PRIMARY KEY)");
const defaults = [...TRUSTED];
const trusted = () => db.prepare("SELECT domain FROM trusted ORDER BY domain").all().map(r => String(r.domain));
const reload = () => TRUSTED.splice(0, TRUSTED.length, ...defaults, ...trusted());
reload();

const app = express();
// These content types force a CORS preflight, so other websites cannot post here.
app.use("/api/analyze", express.text({ type: "message/rfc822", limit: "5mb" }));
app.use(express.json());

app.post("/api/analyze", async (req, res) => {
  if (typeof req.body !== "string") return void res.status(400).json({ error: "Upload an .eml file" });
  const send = (data: object) => res.write(JSON.stringify(data) + "\n");
  res.type("application/x-ndjson");
  try {
    const r = await analyze(req.body);
    const known = db.prepare("SELECT 1 FROM flagged_emails WHERE address=?").get(r.from);
    if (known) { r.verdict = "suspicious"; r.reasons.push("Sender is on your flagged list"); }
    if (r.verdict === "suspicious" && r.from)
      db.prepare(`INSERT INTO flagged_emails(address,verdict,reasons) VALUES(?,'suspicious',?)
        ON CONFLICT(address) DO UPDATE SET times_seen=times_seen+1, reasons=excluded.reasons`)
        .run(r.from, r.reasons.join("; "));
    send({ step: "Rule checks finished" });
    const agent: string[] = [];
    await investigate(r, req.body, step => { agent.push(step); send({ step }); });
    send({ step: "Writing the draft" });
    send({ result: { ...r, agent, draft: await draft(r) } });
  } catch (error) {
    console.error(error);
    send({ error: true });
  }
  res.end();
});

app.get("/api/trusted", (_req, res) => void res.json(trusted()));
app.post("/api/trusted", (req, res) => {
  const domain = String(req.body?.value ?? "").trim().toLowerCase().split("@").pop()!;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) return void res.sendStatus(400);
  db.prepare("INSERT OR IGNORE INTO trusted VALUES(?)").run(domain);
  reload();
  res.sendStatus(204);
});
app.delete("/api/trusted/:domain", (req, res) => {
  db.prepare("DELETE FROM trusted WHERE domain=?").run(req.params.domain);
  reload();
  res.sendStatus(204);
});

app.get("/api/flagged", (req, res) => {
  res.json(db.prepare("SELECT * FROM flagged_emails WHERE instr(address, ?) > 0 ORDER BY flagged_at DESC")
    .all(String(req.query.q ?? "").toLowerCase()));
});
app.patch("/api/flagged/:id", (req, res) => {
  db.prepare("UPDATE flagged_emails SET verdict='fake' WHERE id=?").run(Number(req.params.id));
  res.sendStatus(204);
});
app.delete("/api/flagged/:id", (req, res) => {
  db.prepare("DELETE FROM flagged_emails WHERE id=?").run(Number(req.params.id));
  res.sendStatus(204);
});
app.listen(3001, "127.0.0.1", () => console.log("API on http://127.0.0.1:3001"));
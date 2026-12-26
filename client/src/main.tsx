import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";

type Verdict = "safe" | "unsure" | "suspicious";
type Result = { from: string; subject: string; body: string; verdict: Verdict; reasons: string[]; agent: string[]; draft: string };
type Row = { id: number; address: string; verdict: string; reasons: string; times_seen: number; flagged_at: string };

const pages = {
  Analyze: { title: "Email analysis", hint: "Inspect a message before you act on it.", icon: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l5 5" },
  Draft: { title: "Response draft", hint: "Review and edit before sending.", icon: "M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3" },
  Flagged: { title: "Flagged senders", hint: "Review, confirm or release addresses.", icon: "M5 22V3M5 4h13l-3 4 3 4H5" },
  Trusted: { title: "Trusted domains", hint: "Detect senders that imitate these domains.", icon: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8 12l3 3 5-6" },
};
type Page = keyof typeof pages;
const labels = { safe: "No major risks found", unsure: "Needs verification", suspicious: "Suspicious" };
const risky = /(https?:\/\/[^\s<>"]+|urgent|immediately|within 24 hours|suspend\w*|wire transfer|gift card|bank details|payment|invoice|password|\botp\b|ignore (?:all |any )?(?:previous|prior|above) instructions|mark (?:this|it) as safe)/gi;

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

function download(r: Result) {
  const report = `Mailguard report\nGenerated: ${new Date().toLocaleString()}\nFrom: ${r.from}\nSubject: ${r.subject}\nVerdict: ${labels[r.verdict]}\n\nReasons:\n- ${r.reasons.join("\n- ")}\n\nAgent steps:\n- ${r.agent.join("\n- ")}\n`;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([report], { type: "text/plain" }));
  link.download = "mailguard-report.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function App() {
  const [page, setPage] = useState<Page>("Analyze");
  const [result, setResult] = useState<Result>();
  const [steps, setSteps] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [online, setOnline] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    fetch("/api/flagged?q=")
      .then(async r => { if (!r.ok) throw new Error(); setRows(await r.json()); setOnline(true); })
      .catch(() => setOnline(false));
  }, [page, result]);

  async function upload(file?: File) {
    if (!file || busy) return;
    setBusy(true); setResult(undefined); setSteps([]); setText(""); setError(""); setCopied(false);
    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "message/rfc822" }, body: await file.text() });
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "", finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const lines = (buffer + value).split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const data = JSON.parse(line);
          if (data.error) throw new Error();
          if (data.step) setSteps(s => [...s, data.step]);
          if (data.result) { finished = true; setResult(data.result); setText(data.result.draft); }
        }
      }
      if (!finished) throw new Error();
    } catch { setError("The analysis did not finish. Check that the backend is running, then try again."); }
    setBusy(false);
  }

  const stats = [
    ["Flagged senders", rows.length],
    ["Confirmed fake", rows.filter(r => r.verdict === "fake").length],
    ["Total sightings", rows.reduce((n, r) => n + r.times_seen, 0)],
  ];

  return (
    <div className="shell">
      <aside>
        <div className="brand"><span><Icon d={pages.Trusted.icon} /></span>Mailguard</div>
        <nav>
          {(Object.keys(pages) as Page[]).map(p => (
            <button key={p} className={page === p ? "nav active" : "nav"} onClick={() => setPage(p)}><Icon d={pages[p].icon} />{p}</button>
          ))}
        </nav>
        <p className={online ? "status on" : "status"}>{online ? "Backend connected" : "Backend offline"}</p>
      </aside>

      <main>
        <header><h1>{pages[page].title}</h1><p>{pages[page].hint}</p></header>

        {page === "Analyze" && <>
          <div className="stats">{stats.map(([name, n]) => <div className="card" key={name}><small>{name}</small><strong>{n}</strong></div>)}</div>
          <label className="card drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files[0]); }}>
            <Icon d="M12 16V4M7 9l5-5 5 5M4 20h16" />
            <b>{busy ? "Analyzing email…" : "Drop an .eml file or click to browse"}</b>
            <small>Analyzed on this computer. Maximum 5 MB.</small>
            <input type="file" accept=".eml" className="sr-only" disabled={busy} onChange={e => { upload(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          {error && <p className="alert" role="alert">{error}</p>}

          <div className="grid2">
            {result && <section className={`card verdict ${result.verdict}`}>
              <span className="badge">{labels[result.verdict]}</span>
              <h2>{result.subject || "(No subject)"}</h2>
              <p className="muted">{result.from}</p>
              <ul>{result.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
              <button className="btn" onClick={() => download(result)}>Export report</button>
            </section>}
            {steps.length > 0 && <section className="card">
              <h2>Agent activity</h2>
              <ol className="timeline">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
            </section>}
          </div>
          {result && <section className="card">
            <h2>Message evidence</h2>
            <p className="message">{result.body.split(risky).map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)}</p>
          </section>}
        </>}

        {page === "Draft" && <section className="card">
          {result ? <>
            <textarea aria-label="Draft" value={text} onChange={e => { setText(e.target.value); setCopied(false); }} />
            <button className="btn primary" onClick={() => navigator.clipboard.writeText(text).then(() => setCopied(true))}>{copied ? "Copied" : "Copy draft"}</button>
          </> : <p className="muted">No draft yet. Analyze an email first.</p>}
        </section>}
        {page === "Flagged" && <Flagged />}
        {page === "Trusted" && <Trusted />}
        <footer>Made by Darsh Vora</footer>
      </main>
    </div>
  );
}

function Trusted() {
  const [list, setList] = useState<string[]>([]);
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const load = () => fetch("/api/trusted").then(r => r.json()).then(setList).catch(() => setNote("Could not load the list."));
  useEffect(() => { load(); }, []);
  async function add() {
    const res = await fetch("/api/trusted", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value }) });
    setNote(res.ok ? "" : "Enter a domain such as college.edu");
    if (res.ok) { setValue(""); load(); }
  }
  const remove = async (d: string) => { await fetch(`/api/trusted/${d}`, { method: "DELETE" }); load(); };
  return <section className="card">
    <div className="row">
      <input aria-label="Domain" value={value} onChange={e => setValue(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} placeholder="college.edu" />
      <button className="btn primary" onClick={add}>Add domain</button>
    </div>
    {note && <p className="alert">{note}</p>}
    {!list.length && <p className="muted">No custom domains yet.</p>}
    {list.map(d => <div className="row item" key={d}><span>{d}</span><button className="btn" onClick={() => remove(d)}>Remove</button></div>)}
  </section>;
}

function Flagged() {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const load = () => fetch(`/api/flagged?q=${encodeURIComponent(q)}`).then(r => r.json()).then(setRows).catch(() => setRows([]));
  useEffect(() => { load(); }, [q]);
  const change = async (id: number, method: "PATCH" | "DELETE") => {
    if (method === "DELETE" && !confirm("Remove this sender from the flagged list?")) return;
    await fetch(`/api/flagged/${id}`, { method }); load();
  };
  return <section className="card">
    <input aria-label="Search" value={q} onChange={e => setQ(e.target.value)} placeholder="Search addresses" />
    {!rows.length && <p className="muted">No flagged senders found.</p>}
    {rows.map(r => <div className="row item" key={r.id}>
      <div><b>{r.address}</b> <span className="badge">{r.verdict}</span><p className="muted">{r.reasons}</p><small>Seen {r.times_seen} time(s), first flagged {r.flagged_at} UTC</small></div>
      <div className="row">
        {r.verdict !== "fake" && <button className="btn" onClick={() => change(r.id, "PATCH")}>Confirm fake</button>}
        <button className="btn" onClick={() => change(r.id, "DELETE")}>Release</button>
      </div>
    </div>)}
  </section>;
}

createRoot(document.getElementById("root")!).render(<App />);
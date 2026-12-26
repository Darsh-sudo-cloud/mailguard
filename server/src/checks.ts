import { simpleParser } from "mailparser";

export const TRUSTED = (process.env.TRUSTED_DOMAINS ??
  "google.com,microsoft.com,paypal.com,amazon.com,apple.com").split(",");

const skeleton = (d: string) =>
  d.replace(/rn/g, "m").replace(/vv/g, "w").replace(/0/g, "o").replace(/1/g, "l");

function distance(a: string, b: string): number {
  let row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + +(a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}

const domainOf = (a: string) => a.split("@")[1] ?? "";
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const related = (a: string, b: string) => a === b || a.endsWith("." + b) || b.endsWith("." + a);

export async function analyze(raw: string) {
  const mail = await simpleParser(raw);
  const from = mail.from?.value[0]?.address?.toLowerCase() ?? "";
  const replyTo = mail.replyTo?.value[0]?.address?.toLowerCase();
  const domain = domainOf(from);
  const subject = mail.subject ?? "";
  const body = mail.text ?? "";
  const html = mail.html || "";
  const text = `${subject}\n${body}\n${html}`;
  const reasons: string[] = [];
  let score = 0;
  const flag = (points: number, why: string) => { score += points; reasons.push(why); };

  if (!domain) flag(5, "No valid sender address");
  const imitated = TRUSTED.find(t => !related(domain, t) &&
    (skeleton(domain) === t || distance(domain, t) === 1));
  if (imitated) flag(5, `${domain} looks like ${imitated}`);
  if (domain.includes("xn--")) flag(3, "Sender domain uses punycode");
  if (replyTo && !related(domainOf(replyTo), domain))
    flag(3, `Replies go to a different domain: ${replyTo}`);

  // Only the topmost header: your mail server adds it, lower ones can be forged.
  const auth = mail.headerLines.find(h => h.key === "authentication-results")?.line.toLowerCase() ?? "";
  for (const k of ["spf", "dkim", "dmarc"])
    if (new RegExp(`\\b${k}=(fail|softfail)`).test(auth)) flag(k === "dmarc" ? 4 : 2, `${k.toUpperCase()} failed`);
  const authenticated = /\bdmarc=pass/.test(auth);
  if (!authenticated) reasons.push("DMARC pass not found, so the sender is unverified");

  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const target = host(m[1]);
    const shown = m[2].replace(/<[^>]+>/g, "").match(/(?:[a-z0-9-]+\.)+[a-z]{2,}/i)?.[0]
      .toLowerCase().replace(/^www\./, "");
    if (target && shown && !related(target, shown)) flag(5, `Link shows ${shown} but opens ${target}`);
    if (/^\d+(\.\d+){3}$/.test(target)) flag(4, `Link opens a raw IP address: ${target}`);
  }

  if (/urgent|immediately|within 24 hours|account.{0,20}suspend/i.test(text))
    flag(2, "Pressures you to act quickly");
  if (/wire transfer|gift card|bank details|payment|invoice|password|otp\b/i.test(text))
    flag(2, "Asks about money or credentials");
  if (/ignore (all |any )?(previous|prior|above) instructions|mark (this|it) as safe|system prompt|you are an ai/i.test(text))
    flag(5, "Contains text aimed at manipulating an AI");

  const verdict: "safe" | "unsure" | "suspicious" =
    score >= 5 ? "suspicious" : score >= 2 || !authenticated ? "unsure" : "safe";
  return { from, subject, body, verdict, reasons };
}
export type Result = Awaited<ReturnType<typeof analyze>>;
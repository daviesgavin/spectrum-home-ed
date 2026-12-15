// Spectrum Home Ed: reminder emails, run once a day by pg_cron (4pm Perth).
// - Registration reminders 30 and 7 days before each deadline in the family's state guide
// - Sunday: "plan the week" nudge for children without a plan for the coming week
// - 1st of the month: last month's summary per child
// Also serves one-click unsubscribe links (GET ?unsub=...).
// Needs the RESEND_API_KEY secret. Deploy with JWT verification off (the cron job and email links have no user token).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE = "https://spectrumhomeed.com";
const FROM = "Spectrum Home Ed <hello@spectrumhomeed.com>";
const KINDS = ["weekly", "monthly", "renewal"] as const;
type Kind = typeof KINDS[number];

const firstKey = (name: string) => { try { const v = JSON.parse(Deno.env.get(name) ?? "{}"); return Array.isArray(v) ? v[0] : Object.values(v)[0]; } catch { return undefined; } };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const niceDate = (d: Date) => d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

async function sign(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)));
  return [...sig].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function page(title: string, body: string, status = 200) {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head><body style="font-family:system-ui,sans-serif;background:#f4f7f7;color:#16323a;padding:40px 20px"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:28px"><h1 style="font-size:22px;margin-top:0">${esc(title)}</h1>${body}<p><a href="${SITE}/app/#/billing" style="color:#1f6f7a">Change email settings in the app</a></p></div></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

function emailHtml(heading: string, inner: string, unsubUrl: string, kindLabel: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f7f7;font-family:Arial,Helvetica,sans-serif;color:#16323a">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#183a40;color:#fff;border-radius:16px 16px 0 0;padding:18px 24px;font-weight:bold;font-size:18px">Spectrum Home Ed</div>
<div style="background:#fff;border-radius:0 0 16px 16px;padding:24px;line-height:1.55;font-size:16px">
<h1 style="font-size:21px;margin:0 0 12px">${esc(heading)}</h1>${inner}
<p style="margin:24px 0 0"><a href="${SITE}/app/" style="background:#1f6f7a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">Open Spectrum Home Ed</a></p>
</div>
<p style="font-size:12px;color:#4e6870;line-height:1.5;padding:12px 8px">You're getting this ${esc(kindLabel)} because you have a Spectrum Home Ed account. <a href="${unsubUrl}" style="color:#4e6870">Stop these emails</a> or change all email settings in the app under Account.</p>
</div></body></html>`;
}

Deno.serve(async (req) => {
  const url = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || (firstKey("SUPABASE_SECRET_KEYS") as string);
  if (!service) return new Response("Server keys are missing", { status: 500 });
  const admin = createClient(url, service);
  const reqUrl = new URL(req.url);
  const fnUrl = `${url}/functions/v1/reminders`;

  // ---------- One-click unsubscribe ----------
  const unsub = reqUrl.searchParams.get("unsub");
  if (unsub) {
    const [uid, kind, sig] = unsub.split(".");
    if (!uid || !kind || !sig || (kind !== "all" && !KINDS.includes(kind as Kind)) || sig !== await sign(service, `${uid}.${kind}`)) return page("That link didn't work", "<p>The link may be incomplete. You can change email settings in the app instead.</p>", 400);
    const { data: u } = await admin.auth.admin.getUserById(uid);
    if (!u?.user) return page("Account not found", "<p>This account no longer exists.</p>", 404);
    const prefs = { weekly: true, monthly: true, renewal: true, ...(u.user.user_metadata?.email_prefs ?? {}) };
    if (kind === "all") KINDS.forEach((k) => (prefs[k] = false)); else prefs[kind as Kind] = false;
    await admin.auth.admin.updateUserById(uid, { user_metadata: { ...u.user.user_metadata, email_prefs: prefs } });
    return page("You're unsubscribed", `<p>You won't get ${kind === "all" ? "any reminder emails" : kind === "weekly" ? "weekly planning reminders" : kind === "monthly" ? "monthly summaries" : "registration reminders"} from us any more.</p>`);
  }

  // ---------- Daily run (cron only) ----------
  const { data: tok } = await admin.from("app_settings").select("value").eq("key", "cron_token").maybeSingle();
  if (!tok?.value || req.headers.get("x-cron-key") !== String(tok.value)) return new Response(JSON.stringify({ error: "Not allowed" }), { status: 401 });
  let body: any = {}; try { body = await req.json(); } catch { /* empty */ }
  const dry = !!body?.dry;
  const only = typeof body?.only === "string" ? body.only.trim().toLowerCase() : "";   // test run: one address, nothing logged
  const test = !!only;
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey && !dry) return new Response(JSON.stringify({ skipped: "RESEND_API_KEY is not set" }), { status: 200 });

  const perth = new Date(Date.now() + 8 * 3600 * 1000); // Perth has no daylight saving
  const today = new Date(Date.UTC(perth.getUTCFullYear(), perth.getUTCMonth(), perth.getUTCDate()));
  const isSunday = body?.force_weekly || today.getUTCDay() === 0;
  const isFirst = body?.force_monthly || today.getUTCDate() === 1;

  // State guides (shared with the website and app) give each family's registration deadlines
  const guideSrc = await (await fetch(`${SITE}/app/state-guides.js`)).text();
  const win: any = {}; new Function("window", guideSrc)(win);
  const deadlines = (c: any) => { try { return (win.SHE_deadlines?.(c) ?? []) as any[]; } catch { return []; } };

  const users: any[] = [];
  for (let p = 1; p < 20; p++) { const { data } = await admin.auth.admin.listUsers({ page: p, perPage: 1000 }); users.push(...(data?.users ?? [])); if ((data?.users ?? []).length < 1000) break; }
  const { data: kids } = await admin.from("children").select("*");
  const { data: members } = await admin.from("child_members").select("child_id,user_id");
  const weekStart = (() => { const d = new Date(today); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7 || 7)); return iso(d); })(); // next Monday

  const sent: any[] = [], errors: string[] = [];
  async function send(u: any, kind: Kind, key: string, subject: string, heading: string, inner: string, label: string) {
    if (!test) { const { error: dup } = await admin.from("email_log").insert({ user_id: u.id, kind, key }); if (dup) return; } // already sent
    const unsubUrl = `${fnUrl}?unsub=${u.id}.${kind}.${await sign(service, `${u.id}.${kind}`)}`;
    if (dry) { sent.push({ to: u.email, kind, subject }); if (!test) await admin.from("email_log").delete().eq("user_id", u.id).eq("kind", kind).eq("key", key); return; }
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${resendKey}`, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [u.email], subject: test ? `[Test] ${subject}` : subject, html: emailHtml(heading, inner, unsubUrl, label), headers: { "List-Unsubscribe": `<${unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }) });
    if (!r.ok) { const et = (await r.text()).slice(0, 300); console.error("Resend error", r.status, et); errors.push(`${r.status}: ${et}`); if (test) return; await admin.from("email_log").delete().eq("user_id", u.id).eq("kind", kind).eq("key", key); return; }
    sent.push({ to: u.email, kind, subject });
  }

  for (const u of users) {
    if (!u.email || !u.email_confirmed_at) continue;
    if (only && u.email.toLowerCase() !== only) continue;
    const prefs = { weekly: u.user_metadata?.account_type !== "pro", monthly: true, renewal: true, ...(u.user_metadata?.email_prefs ?? {}) };
    const own = (kids ?? []).filter((k: any) => k.parent_id === u.id);
    const sharedIds = new Set((members ?? []).filter((m: any) => m.user_id === u.id).map((m: any) => m.child_id));
    const mine = [...own, ...(kids ?? []).filter((k: any) => sharedIds.has(k.id))];
    if (!mine.length) continue;

    // Registration reminders: 30 and 7 days before (and the day a window opens), for children the family owns
    if (prefs.renewal) for (const c of own) {
      for (const d of deadlines(c)) {
        if (d.info || !(d.due instanceof Date)) continue;
        const days = Math.round((Date.UTC(d.due.getFullYear(), d.due.getMonth(), d.due.getDate()) - today.getTime()) / 864e5);
        if (![30, 7].includes(days) && !(d.opens && days === 0)) continue;
        await send(u, "renewal", `${c.id}|${d.title}|${iso(d.due)}|${days}`, `${c.name}: ${d.title}${days ? ` in ${days} days` : " now"}`, `${d.title}`,
          `<p>${esc(c.name)}'s home education ${days ? `deadline is coming up on <b>${esc(niceDate(new Date(Date.UTC(d.due.getFullYear(), d.due.getMonth(), d.due.getDate()))))}</b>` : "window is <b>open now</b>"}: ${esc(d.title.toLowerCase())}.</p><p>The ${esc(win.SHE_GUIDES?.[c.state]?.name ?? "")} guide in the app has the steps, and the progress report and evidence portfolio can help you get ready.</p>`, "registration reminder");
      }
    }

    // Sunday: plan the coming week
    if (prefs.weekly && isSunday) {
      const { data: planned } = await admin.from("plans").select("child_id").in("child_id", mine.map((k: any) => k.id)).eq("week_start", weekStart);
      const done = new Set((planned ?? []).map((p: any) => p.child_id));
      const todo = mine.filter((k: any) => !done.has(k.id));
      if (todo.length) await send(u, "weekly", weekStart, `Plan next week for ${todo.map((k: any) => k.name).join(" and ")}`, "Ready for next week?",
        `<p>${todo.length === 1 ? `${esc(todo[0].name)} doesn't` : `${esc(todo.map((k: any) => k.name).join(", "))} don't`} have a plan for the week starting ${esc(niceDate(new Date(weekStart + "T00:00:00Z")))} yet.</p><p>It takes a minute: open ${todo.length === 1 ? "their" : "each child's"} page and tap <b>${u.user_metadata?.account_type === "pro" ? "Plan a session" : "Make this week's plan"}</b>.</p>`, "weekly planning reminder");
    }

    // 1st of the month: last month's summary
    if (prefs.monthly && isFirst) {
      const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)), to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
      const f = iso(from), t = iso(to), ids = mine.map((k: any) => k.id);
      const [pl, ev, gt, wd] = await Promise.all([
        admin.from("plans").select("id,child_id").in("child_id", ids).gte("week_start", f).lte("week_start", t),
        admin.from("evidence").select("child_id").in("child_id", ids).gte("taken_on", f).lte("taken_on", t),
        admin.from("goal_trials").select("child_id,rating").in("child_id", ids).gte("logged_on", f).lte("logged_on", t),
        admin.from("comm_words").select("child_id").in("child_id", ids).gte("noted_on", f).lte("noted_on", t)]);
      const planIds = (pl.data ?? []).map((p: any) => p.id);
      const { data: logs } = planIds.length ? await admin.from("lesson_logs").select("plan_id,rating").in("plan_id", planIds) : { data: [] };
      const rows = mine.map((k: any) => { const kp = (pl.data ?? []).filter((p: any) => p.child_id === k.id).map((p: any) => p.id);
        const kl = (logs ?? []).filter((l: any) => kp.includes(l.plan_id) && l.rating && l.rating !== "skipped");
        const kt = (gt.data ?? []).filter((x: any) => x.child_id === k.id);
        return { k, plans: kp.length, lessons: kl.length, ind: kl.filter((l: any) => l.rating === "I").length, photos: (ev.data ?? []).filter((x: any) => x.child_id === k.id).length,
          tries: kt.length, tind: kt.filter((x: any) => x.rating === "I").length, words: (wd.data ?? []).filter((x: any) => x.child_id === k.id).length }; });
      if (rows.some((r) => r.plans || r.lessons || r.tries || r.words || r.photos)) {
        const month = from.toLocaleDateString("en-AU", { month: "long", timeZone: "UTC" });
        await send(u, "monthly", f, `${month} at a glance`, `${month} at a glance`, rows.map((r) => `<p><b>${esc(r.k.name)}</b><br>${[
          r.plans ? `${r.plans} weekly ${r.plans === 1 ? "plan" : "plans"}` : "", r.lessons ? `${r.lessons} lessons recorded (${r.ind} on their own)` : "",
          r.tries ? `${r.tries} goal tries tapped (${r.tind} independent)` : "", r.words ? `${r.words} new ${r.words === 1 ? "word or phrase" : "words and phrases"}` : "",
          r.photos ? `${r.photos} ${r.photos === 1 ? "photo or video" : "photos and videos"}` : ""].filter(Boolean).join(" · ") || "Nothing recorded last month."}</p>`).join("") +
          `<p>The progress report and evidence portfolio in the app turn these records into something you can print or share.</p>`, "monthly summary");
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, dry, test, sent: sent.length, emails: dry || test ? sent : undefined, errors: errors.length ? errors : undefined }), { headers: { "content-type": "application/json" } });
});

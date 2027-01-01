// Spectrum Home Ed: reminder emails, run once a day by pg_cron (4pm Perth).
// - Registration reminders 30 and 7 days before each deadline in the family's state guide
// - Sunday: "plan the week" nudge for children without a plan for the coming week
// - 1st of the month: last month's summary per child
// - Welcome emails for new parent accounts: the day they join, day 3 and day 7 (accounts made from 17 Dec 2026)
// Also serves one-click unsubscribe links (GET ?unsub=...), and emails the admins when a help or feedback
// message arrives (POST {"help_id": "..."} from a database trigger, using the same cron key).
// Needs the RESEND_API_KEY secret. Deploy with JWT verification off (the cron job and email links have no user token).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE = "https://spectrumhomeed.com";
const FROM = "Spectrum Home Ed <hello@spectrumhomeed.com>";
const KINDS = ["weekly", "monthly", "renewal", "welcome", "news"] as const;
const WELCOME_FROM = Date.UTC(2026, 11, 16, 16); // 17 Dec 2026, midnight Perth: earlier accounts don't get the welcome series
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
    return page("You're unsubscribed", `<p>You won't get ${kind === "all" ? "any reminder emails" : kind === "weekly" ? "weekly planning reminders" : kind === "monthly" ? "monthly summaries" : kind === "welcome" ? "getting-started emails" : kind === "news" ? "news about new features" : "registration reminders"} from us any more.</p>`);
  }

  // ---------- Send one email from hello@ (admins in the dashboard, or the scheduled helper with the cron key) ----------
  const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
  const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "content-type": "application/json" } });
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const sendOne = async (m: any, by: string, bcc: string[]) => {
    const rk = Deno.env.get("RESEND_API_KEY"); if (!rk) return reply({ error: "Email isn't set up on the server (RESEND_API_KEY)." }, 500);
    const subject = String(m?.subject ?? "").replace(/\s+/g, " ").trim().slice(0, 150), text = String(m?.text ?? "").replace(/\r/g, "").trim();
    if (!subject || !text) return reply({ error: "Add a subject and a message." }, 400);
    if (text.length > 8000) return reply({ error: "That message is too long (8,000 characters at most)." }, 400);
    let to = String(m?.to ?? "").trim().toLowerCase(), fb: any = null;
    if (m?.feedback_id) { // replying to a help message: the address comes from the account, not from the request
      const { data } = await admin.from("feedback").select("id,user_id").eq("id", String(m.feedback_id)).maybeSingle(); fb = data;
      if (!fb) return reply({ error: "That help message wasn't found." }, 404);
      const { data: who } = await admin.auth.admin.getUserById(fb.user_id); to = (who?.user?.email ?? "").toLowerCase(); }
    if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/i.test(to)) return reply({ error: "That email address doesn't look right." }, 400);
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin.from("admin_emails").select("id", { count: "exact", head: true }).gte("sent_at", since);
    if ((count ?? 0) >= 100) return reply({ error: "100 emails have gone out in the last 24 hours, which is the safety limit. Try again tomorrow." }, 429);
    const paras = text.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
    const html = `<!doctype html><html><body style="margin:0;background:#f4f7f7;font-family:Arial,Helvetica,sans-serif;color:#16323a"><div style="max-width:560px;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:14px;padding:24px;line-height:1.55;font-size:16px">${paras}</div><p style="font-size:12px;color:#5b7078;text-align:center;margin-top:14px">Spectrum Home Ed · <a href="${SITE}" style="color:#5b7078">spectrumhomeed.com</a> · Reply to this email to get in touch.</p></div></body></html>`;
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${rk}`, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [to], subject, html, text, reply_to: "hello@spectrumhomeed.com", ...(bcc.length ? { bcc } : {}) }) });
    if (!r.ok) { const et = (await r.text()).slice(0, 300); console.error("Resend error", r.status, et); return reply({ error: "The email couldn't be sent. Try again in a minute." }, 502); }
    const rid = (await r.json().catch(() => ({})))?.id ?? null;
    await admin.from("admin_emails").insert({ sent_by: by, to_email: to, subject, body: text, feedback_id: fb?.id ?? null, resend_id: rid });
    if (fb) await admin.from("feedback").update({ status: "done", replied_at: new Date().toISOString(), reply_text: text }).eq("id", fb.id);
    return reply({ ok: true, to });
  };
  const authz = req.headers.get("authorization") ?? "";
  if (!req.headers.get("x-cron-key") && authz.startsWith("Bearer ")) {
    const { data: ud } = await admin.auth.getUser(authz.slice(7));
    const me = (ud?.user?.email ?? "").toLowerCase();
    const { data: adm } = me ? await admin.from("admins").select("email").ilike("email", me).maybeSingle() : { data: null };
    if (!adm) return reply({ error: "Only admins can send emails." }, 403);
    let b: any = {}; try { b = await req.json(); } catch { /* empty */ }
    if (!b?.send) return reply({ error: "Nothing to send." }, 400);
    return sendOne(b.send, me, [me]);
  }

  // ---------- Daily run (cron only) ----------
  const { data: tok } = await admin.from("app_settings").select("value").eq("key", "cron_token").maybeSingle();
  if (!tok?.value || req.headers.get("x-cron-key") !== String(tok.value)) return new Response(JSON.stringify({ error: "Not allowed" }), { status: 401 });
  let body: any = {}; try { body = await req.json(); } catch { /* empty */ }
  if (body?.send) { // the scheduled helper replying to a family: copy every admin in
    const { data: adms } = body.send.copy_admins === false ? { data: [] } : await admin.from("admins").select("email");
    return sendOne(body.send, body.send.copy_admins === false ? "test" : "helper", [...new Set((adms ?? []).map((a: any) => String(a.email).toLowerCase()).filter(Boolean))]);
  }

  // ---------- News email to account holders (cron key only): {broadcast:{subject, heading, html, audience, dry_run, only}} ----------
  // Skips anyone who has turned off news or all emails; every email has a one-click unsubscribe link and List-Unsubscribe header.
  if (body?.broadcast) {
    const bc = body.broadcast, rk = Deno.env.get("RESEND_API_KEY");
    const subject = String(bc.subject ?? "").trim().slice(0, 150), heading = String(bc.heading ?? subject).trim().slice(0, 150), inner = String(bc.html ?? "");
    if (!subject || !inner) return reply({ error: "Add a subject and html." }, 400);
    const audience: string[] = Array.isArray(bc.audience) && bc.audience.length ? bc.audience : ["family", "pro"];
    const only = bc.only ? String(bc.only).toLowerCase() : null;
    const all: any[] = []; for (let page = 1; page < 50; page++) { const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 }); const list = data?.users ?? []; all.push(...list); if (list.length < 200) break; }
    const { data: adms } = await admin.from("admins").select("email"); const adminSet = new Set((adms ?? []).map((a: any) => String(a.email).toLowerCase()));
    const picked = all.filter((u) => u.email && u.email_confirmed_at && audience.includes(u.user_metadata?.account_type ?? "family"))
      .filter((u) => (u.user_metadata?.email_prefs ?? {}).news !== false)
      .filter((u) => only ? u.email.toLowerCase() === only : !adminSet.has(u.email.toLowerCase()) || bc.include_admins);
    if (bc.dry_run) return reply({ dry_run: true, count: picked.length, types: picked.reduce((o: any, u) => { const t = u.user_metadata?.account_type ?? "family"; o[t] = (o[t] ?? 0) + 1; return o; }, {}) });
    if (!rk) return reply({ error: "RESEND_API_KEY is not set" }, 500);
    let sent = 0; const failed: string[] = [];
    for (const u of picked) {
      const unsubUrl = `${fnUrl}?unsub=${u.id}.news.${await sign(service, `${u.id}.news`)}`;
      const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${rk}`, "content-type": "application/json" },
        body: JSON.stringify({ from: FROM, to: [u.email], subject: only ? `[Test] ${subject}` : subject, html: emailHtml(heading, inner, unsubUrl, "news email"),
          headers: { "List-Unsubscribe": `<${unsubUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }) });
      const j: any = await r.json().catch(() => ({}));
      if (r.ok) { sent++; await admin.from("admin_emails").insert({ sent_by: only ? "news-test" : "news", to_email: u.email, subject, body: inner.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 8000), resend_id: j?.id ?? null }); }
      else failed.push(u.email.replace(/^(.).*@/, "$1***@"));
      await new Promise((res) => setTimeout(res, 650)); // stay under the email service's rate limit
    }
    return reply({ sent, failed });
  }

  // ---------- Help or feedback message: email the admins ----------
  if (body && "help_id" in body && typeof body.help_id !== "string") return new Response(JSON.stringify({ error: "help_id missing" }), { status: 400 });
  if (typeof body?.help_id === "string") {
    const rk = Deno.env.get("RESEND_API_KEY"); if (!rk) return new Response(JSON.stringify({ skipped: "RESEND_API_KEY is not set" }));
    const { data: f } = await admin.from("feedback").select("*").eq("id", body.help_id).maybeSingle();
    if (!f) return new Response(JSON.stringify({ error: "not found" }), { status: 404 });
    const { data: who } = await admin.auth.admin.getUserById(f.user_id);
    const { data: adms } = await admin.from("admins").select("email");
    const to = [...new Set((adms ?? []).map((a: any) => String(a.email).toLowerCase()).filter(Boolean))];
    if (!to.length) return new Response(JSON.stringify({ skipped: "no admins" }));
    const KIND: Record<string, string> = { problem: "Something isn't working", question: "A question", idea: "An idea", thanks: "A thank-you", checkin: "Check-in" };
    const what = f.kind ? KIND[f.kind] ?? f.kind : f.rating ? `Rating: ${f.rating} out of 5` : "Feedback";
    const from = who?.user?.email ?? "a user";
    const rows = [["From", from], ["Account", who?.user?.user_metadata?.account_type ?? "family"], ["Page", f.page], ["Device", f.device], ["Happy to be contacted", f.reply_ok ? "Yes" : f.reply_ok === false ? "No" : ""],
      ["Screenshots", (f.shots ?? []).length ? `${f.shots.length} attached (see the admin inbox)` : ""], ["OK to quote", f.quote_ok ? `Yes${f.quote_name ? `, as ${f.quote_name}` : ""}` : ""]].filter((r) => r[1]);
    const inner = `<p style="white-space:pre-wrap;background:#f4f7f7;border-radius:10px;padding:12px 14px">${esc(f.comment || "(no message)")}</p>
<table style="font-size:14px;border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="padding:3px 12px 3px 0;color:#4e6870">${esc(k)}</td><td style="padding:3px 0">${esc(v)}</td></tr>`).join("")}</table>
<p style="margin:20px 0 0"><a href="${SITE}/app/#/admin" style="background:#1f6f7a;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">Open the admin inbox</a></p>`;
    const html = `<!doctype html><html><body style="margin:0;background:#f4f7f7;font-family:Arial,Helvetica,sans-serif;color:#16323a"><div style="max-width:560px;margin:0 auto;padding:24px 16px"><div style="background:#183a40;color:#fff;border-radius:16px 16px 0 0;padding:18px 24px;font-weight:bold;font-size:18px">Spectrum Home Ed · Help inbox</div><div style="background:#fff;border-radius:0 0 16px 16px;padding:24px;line-height:1.55;font-size:16px"><h1 style="font-size:21px;margin:0 0 12px">${esc(what)}</h1>${inner}</div><p style="font-size:12px;color:#4e6870;padding:12px 8px">You get these because you're an admin of Spectrum Home Ed.</p></div></body></html>`;
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${rk}`, "content-type": "application/json" },
      body: JSON.stringify({ from: FROM, to, subject: `Help inbox: ${what}${f.comment ? ` · ${String(f.comment).replace(/\s+/g, " ").slice(0, 60)}` : ""}`, html, ...(f.reply_ok && who?.user?.email ? { reply_to: who.user.email } : {}) }) });
    if (!r.ok) { const et = (await r.text()).slice(0, 300); console.error("Resend error", r.status, et); return new Response(JSON.stringify({ error: et }), { status: 502 }); }
    return new Response(JSON.stringify({ ok: true, to: to.length }), { headers: { "content-type": "application/json" } });
  }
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
  const { data: anyPlans } = await admin.from("plans").select("child_id");
  const planned = new Set((anyPlans ?? []).map((p: any) => p.child_id));
  const { data: workerRows } = await admin.from("workers").select("user_id");
  const hasWorkerProfile = new Set((workerRows ?? []).map((w: any) => w.user_id));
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
    const prefs = { weekly: u.user_metadata?.account_type !== "pro", monthly: true, renewal: true, welcome: true, ...(u.user_metadata?.email_prefs ?? {}) };
    const own = (kids ?? []).filter((k: any) => k.parent_id === u.id);
    const sharedIds = new Set((members ?? []).filter((m: any) => m.user_id === u.id).map((m: any) => m.child_id));
    const mine = [...own, ...(kids ?? []).filter((k: any) => sharedIds.has(k.id))];

    // Welcome series for new parent accounts: day 0 (sent at the next 4pm run), day 3 and day 7
    const atype = u.user_metadata?.account_type ?? "family";
    const made = new Date(u.created_at).getTime();
    // Support workers who signed up but haven't finished their directory profile: one friendly nudge, 1 to 7 days after joining
    if (prefs.welcome && atype === "worker" && !hasWorkerProfile.has(u.id) && (made >= WELCOME_FROM || test)) {
      const madePerth = new Date(made + 8 * 3600 * 1000);
      const age = test && typeof body?.welcome_day === "number" ? body.welcome_day
        : Math.round((today.getTime() - Date.UTC(madePerth.getUTCFullYear(), madePerth.getUTCMonth(), madePerth.getUTCDate())) / 864e5);
      if (age >= 1 && age <= 7) {
        await send(u, "welcome", "wk1", "Finish your profile so families can find you", "Families can't see you yet", `<p>Thanks for signing up to the Spectrum Home Ed support worker directory. Your profile isn't finished yet, so families searching near you can't see you.</p>
<p>It takes about five minutes: the suburbs you cover, when you're free, your experience with autistic and nonverbal people, and your checks (Working with Children, NDIS screening, first aid). You choose what to show, and families message you inside the app, so your phone number stays private until you decide to share it.</p>
<p style="margin:18px 0 0"><a href="${SITE}/app/#/carers/me" style="color:#1f6f7a;font-weight:bold">Finish my profile →</a></p>
<p>Listing yourself is free. If you get stuck, tap <b>Help</b> at the top of the app and it comes straight to me.</p><p>Gavin<br>Spectrum Home Ed</p>`, "getting-started email");
      }
    }
    if (prefs.welcome && atype === "family" && (made >= WELCOME_FROM || test)) {
      const madePerth = new Date(made + 8 * 3600 * 1000);
      const age = test && typeof body?.welcome_day === "number" ? body.welcome_day
        : Math.round((today.getTime() - Date.UTC(madePerth.getUTCFullYear(), madePerth.getUTCMonth(), madePerth.getUTCDate())) / 864e5);
      const c0 = own[0] ?? mine[0], name = c0?.name ?? "";
      const st = c0?.state ? win.SHE_GUIDES?.[c0.state] : null;
      const btn = (href: string, t: string) => `<p style="margin:18px 0 0"><a href="${href}" style="color:#1f6f7a;font-weight:bold">${esc(t)} →</a></p>`;
      if (age >= 0 && age <= 2) {
        const step = !mine.length ? `<p><b>Start by adding your child.</b> It takes about two minutes: their name, age, your state, how they communicate and what they love. Favourite shows, songs, foods and places all count. The more you tell us, the more the lessons sound like them.</p>${btn(`${SITE}/app/#/child/new`, "Add your child")}`
          : !mine.some((k: any) => planned.has(k.id)) ? `<p><b>Next: make ${esc(name)}'s first week.</b> Open their page and tap <b>Make this week's plan</b>. In about a minute you'll have short lessons built around what ${esc(name)} loves, mapped to your state's curriculum. Your first personalised week is free.</p>${btn(`${SITE}/app/#/child/${c0.id}`, `Open ${name}'s page`)}`
          : `<p><b>You've made your first plan. Nice work.</b> After each lesson, tap <b>Full help</b>, <b>Prompted</b> or <b>Independent</b>. It takes a second, and it becomes the progress record your state asks for. Add a photo or short video when something goes well.</p>`;
        await send(u, "welcome", "w0", "Welcome to Spectrum Home Ed", "Welcome! Here's where to start", `<p>Hi, I'm Gavin. I'm a dad in Perth home-educating my nonverbal autistic son, Huey, and I built Spectrum Home Ed for families like ours. Thanks for joining.</p>${step}
<p>Want to see what a plan looks like first? Here's <a href="${SITE}/example/" style="color:#1f6f7a">a real week the app made for Huey</a>.</p><p>If anything is confusing, tap <b>Help</b> at the top of the app and it comes straight to me.</p>`, "getting-started email");
      } else if (age >= 3 && age <= 5) {
        await send(u, "welcome", "w3", "Free tools you might have missed", "Free tools you might have missed", `<p>These are free on every account, even before you subscribe:</p><ul style="padding-left:20px">
<li><b>Spectrum Talk phrase board</b>: a talking picture board that works on any phone or tablet, even offline. <a href="${SITE}/board/" style="color:#1f6f7a">Open it</a>.</li>
<li><b>Goal tracking</b>: tap after each try, and see progress you can paste into NDIS reports.</li>
<li><b>Visual schedules</b>: First/Then boards and routines with ${name ? `${esc(name)}'s` : "your child's"} favourite things. Print, laminate and velcro.</li>
<li><b>Words and phrases record</b>: every new word, sign or AAC message, dated, so you can see language growing.</li>
<li><b>Support worker directory</b>: search for support workers near you who understand autism, and message them in the app. <a href="${SITE}/app/#/carers" style="color:#1f6f7a">Search near you</a>.</li></ul>
<p>You'll find the tools on ${name ? `${esc(name)}'s` : "your child's"} page in the app.</p>`, "getting-started email");
      } else if (age >= 7 && age <= 9) {
        await send(u, "welcome", "w7", st ? `Home education in ${st.name}, step by step` : "Your state's registration, step by step", st ? `Registering in ${st.name}` : "Your state's registration, step by step", `<p>Every state registers home educators differently. The app has a step-by-step guide for ${st ? esc(st.name) : "yours"}: who to contact, what to send, and what happens at each yearly review.</p>
<ul style="padding-left:20px"><li><b>Add your dates</b> in the guide, and we'll email you 30 and 7 days before each deadline.</li>
<li><b>Registration pack</b>: the written program your state asks for, drafted from ${name ? `${esc(name)}'s` : "your child's"} profile, ready for you to check and send.</li>
<li><b>Evidence as you go</b>: lesson records, photos and short videos are kept by learning area, so a review becomes a conversation about how your child is going.</li></ul>
${c0 ? btn(`${SITE}/app/#/child/${c0.id}`, "Open the guide on your child's page") : btn(`${SITE}/home-education/`, "Read the state guides")}
<p style="font-size:14px;color:#4e6870">The app follows each state's published requirements, but the final decision is always your state's home education authority's.</p>
<h2 style="font-size:18px;margin:22px 0 8px">Give a month, get a month</h2>
<p>Know another family who'd find this useful? Share your own invite link (it's on your home screen and under Account and billing). When they subscribe through it, their first month is free, and you get a month free too.</p>
${btn(`${SITE}/app/#/billing`, "Get my invite link")}`, "getting-started email");
      }
    }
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

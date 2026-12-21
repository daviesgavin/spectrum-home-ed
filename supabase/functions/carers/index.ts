// Spectrum Home Ed: support worker directory helper.
//   action "verify": automatic checks on a worker's listing. Clean listings go live; anything odd goes to the admin for a look.
//   action "notify": emails the other person in a conversation that they have a new message (no message text in the email).
// Secrets used: ANTHROPIC_API_KEY (reads the photo of the check card), RESEND_API_KEY (emails). Deploy with "Verify JWT" off;
// the function checks the signed-in user itself.
// Note: these checks confirm the details are consistent. They do NOT confirm a check is current with the state.
// Families are told to check the worker themselves on the official state website before engaging them.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE = "https://spectrumhomeed.com";
const FROM = "Spectrum Home Ed <hello@spectrumhomeed.com>";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const firstKey = (name: string) => { try { const v = JSON.parse(Deno.env.get(name) ?? "{}"); return Array.isArray(v) ? v[0] : Object.values(v)[0]; } catch { return undefined; } };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const norm = (s: unknown) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const letters = (s: unknown) => String(s ?? "").toUpperCase().normalize("NFD").replace(/[^A-Z]/g, "");

// Checksum used by the Australian Business Register
function abnValid(abn: string) {
  if (!/^\d{11}$/.test(abn)) return false;
  const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const d = abn.split("").map(Number); d[0] -= 1;
  return d.reduce((a, x, i) => a + x * w[i], 0) % 89 === 0;
}
function numberLooksRight(state: string, num: string) {
  const n = num.trim().toUpperCase();
  if (state === "NSW") return /^(WWC|APP)\s?\d{7}[EV]?$/.test(n.replace(/\s/g, ""));
  return /^[A-Z0-9][A-Z0-9 \/-]{3,22}$/.test(n) && (n.match(/\d/g) ?? []).length >= 5;
}

function emailHtml(heading: string, inner: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f7f7;font-family:Arial,Helvetica,sans-serif;color:#16323a">
  <div style="max-width:560px;margin:0 auto;padding:24px 16px"><div style="background:#fff;border-radius:14px;padding:24px">
  <p style="margin:0 0 6px;font-weight:bold;color:#1f7a87">Spectrum Home Ed</p><h1 style="font-size:20px;margin:0 0 14px">${esc(heading)}</h1>${inner}</div>
  <p style="font-size:12px;color:#5b7078;text-align:center;margin-top:14px">You're getting this because you use the Spectrum Home Ed support worker directory.</p></div></body></html>`;
}
async function sendEmail(to: string[], subject: string, html: string) {
  const key = Deno.env.get("RESEND_API_KEY"); if (!key || !to.length) return false;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: FROM, to, subject, html }) });
  if (!r.ok) console.error("email failed", r.status, (await r.text()).slice(0, 200));
  return r.ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || (firstKey("SUPABASE_PUBLISHABLE_KEYS") as string);
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || (firstKey("SUPABASE_SECRET_KEYS") as string);
  const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const admin = createClient(url, service);
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Please sign in again." }, 401);
  let body: any; try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  // ---------- new message email ----------
  if (body?.action === "notify") {
    const { data: t } = await admin.from("carer_threads").select("*").eq("id", String(body.thread_id ?? "")).maybeSingle();
    if (!t || ![t.family_id, t.worker_id].includes(user.id) || t.blocked_by) return json({ ok: false });
    const toFamily = user.id === t.worker_id;
    const recipient = toFamily ? t.family_id : t.worker_id;
    const readAt = toFamily ? t.family_read_at : t.worker_read_at;
    const emailedAt = toFamily ? t.family_emailed_at : t.worker_emailed_at;
    // One email per conversation until they've read it, and never more than one every 30 minutes
    if (emailedAt && (!readAt || new Date(emailedAt) > new Date(readAt)) ) return json({ ok: true, skipped: "waiting" });
    if (emailedAt && Date.now() - new Date(emailedAt).getTime() < 30 * 60e3) return json({ ok: true, skipped: "recent" });
    const { data: u } = await admin.auth.admin.getUserById(recipient);
    const email = u?.user?.email; if (!email) return json({ ok: false });
    let from = "Someone";
    if (toFamily) { const { data: w } = await admin.from("workers").select("first_name").eq("user_id", t.worker_id).maybeSingle(); from = w?.first_name ? `${w.first_name} (support worker)` : "A support worker"; }
    else from = t.family_name ? `${t.family_name} (a family)` : "A family";
    const link = `${SITE}/app/#/carers/messages/${t.id}`;
    const ok = await sendEmail([email], "You have a new message on Spectrum Home Ed",
      emailHtml("You have a new message", `<p>${esc(from)} sent you a message in the Spectrum Home Ed support worker directory.</p>
      <p><a href="${link}" style="display:inline-block;background:#1f7a87;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Read and reply</a></p>
      <p style="font-size:13px;color:#5b7078">For your safety, keep early conversations in the app, meet somewhere public first, and ${toFamily ? "always check a support worker's Working with Children Check yourself before they work with your child." : "never send bank or ID details by message."}</p>`));
    if (ok) await admin.from("carer_threads").update(toFamily ? { family_emailed_at: new Date().toISOString() } : { worker_emailed_at: new Date().toISOString() }).eq("id", t.id);
    return json({ ok });
  }

  // ---------- automatic listing checks ----------
  if (body?.action === "verify") {
    const { data: w } = await admin.from("workers").select("*").eq("user_id", user.id).maybeSingle();
    if (!w) return json({ error: "Save your listing first." }, 400);
    if (w.status !== "checking") return json({ status: w.status, flags: w.flags ?? [] });

    // Keep AI costs in check: 6 automatic checks a day per person
    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin.from("ai_usage").select("id", { count: "exact", head: true }).eq("parent_id", user.id).eq("kind", "wwc_check").gte("created_at", since);
    if ((count ?? 0) >= 6) return json({ error: "You've run the check a few times today. Please try again tomorrow." }, 429);

    const flags: string[] = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const need = ["first_name", "suburb", "wwc_state", "wwc_number", "wwc_given", "wwc_family", "wwc_expiry", "wwc_doc", "consent_at"];
    if (need.some((k) => !w[k])) flags.push("missing_details");
    if (w.wwc_state === "NSW" && !w.wwc_dob) flags.push("missing_details");
    if (w.wwc_expiry && new Date(w.wwc_expiry) < today) flags.push("check_expired");
    if (w.wwc_state && w.wwc_number && !numberLooksRight(w.wwc_state, w.wwc_number)) flags.push("number_format");
    if (w.wwc_state && w.state && w.wwc_state !== w.state) flags.push("check_from_other_state");
    if (w.abn && !abnValid(w.abn)) flags.push("abn_invalid");

    let ai: any = null;
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (w.wwc_doc && apiKey) {
      try {
        const { data: file, error } = await admin.storage.from("worker-docs").download(w.wwc_doc);
        if (error || !file) throw new Error("download");
        const buf = new Uint8Array(await file.arrayBuffer());
        let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        const media = file.type && /image\/(jpeg|png|webp)/.test(file.type) ? file.type : "image/jpeg";
        const model = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
        const schema = { type: "object", properties: {
          is_check: { type: "boolean", description: "True only if this is a Working with Children Check card, clearance letter/email, blue card, Ochre card, WWVP or RWVP registration, or an NDIS worker screening clearance" },
          kind: { type: "string", description: "What the document is, in a few words" },
          state: { type: "string", description: "Issuing state or territory abbreviation (NSW, VIC, QLD, WA, SA, TAS, ACT, NT) or empty" },
          full_name: { type: "string", description: "Card holder's name exactly as shown" },
          number: { type: "string", description: "Check, card or clearance number exactly as shown" },
          expiry: { type: "string", description: "Expiry date as YYYY-MM-DD, or empty if not shown" },
          looks_edited: { type: "boolean", description: "True if parts of the image look digitally altered or pasted in" },
        }, required: ["is_check", "kind", "state", "full_name", "number", "expiry", "looks_edited"] };
        const resp = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: AbortSignal.timeout(60_000),
          headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" },
          body: JSON.stringify({ model, max_tokens: 600, system: "You read Australian Working with Children Check documents to confirm the details typed into a form match the document. Report only what is visible. Do not guess.",
            tools: [{ name: "save_reading", description: "Save what the document shows. Always call this tool exactly once.", input_schema: schema }], tool_choice: { type: "auto" }, // forcing one tool isn't supported by the current model
            messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: media, data: btoa(bin) } }, { type: "text", text: "Read this document. Reply by calling the save_reading tool once. Do not reply with text." }] }] }) });
        if (!resp.ok) throw new Error("ai " + resp.status);
        const out = await resp.json();
        ai = (out.content ?? []).find((c: any) => c.type === "tool_use")?.input ?? null;
        if (!ai) { const t = (out.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join(""); const m = t.match(/\{[\s\S]*\}/); if (m) { try { ai = JSON.parse(m[0]); } catch { /* none */ } } }
        const u = out.usage ?? {}, i = Number(u.input_tokens) || 0, o = Number(u.output_tokens) || 0;
        await admin.from("ai_usage").insert({ parent_id: user.id, kind: "wwc_check", model, input_tokens: i, output_tokens: o, cost_usd: (i * 2 + o * 10) / 1e6 });
        if (!ai) throw new Error("ai gave no reading");
      } catch (e) { console.error("doc read failed", String(e)); flags.push("auto_check_failed"); }
    } else if (w.wwc_doc) flags.push("auto_check_failed");

    if (ai) {
      if (!ai.is_check) flags.push("doc_not_a_check");
      else {
        const a = norm(ai.number), b = norm(w.wwc_number);
        if (!a || !b || !(a === b || (a.length >= 6 && b.startsWith(a)) || (b.length >= 6 && a.startsWith(b)))) flags.push("doc_number_mismatch");
        const fam = letters(w.wwc_family), name = letters(ai.full_name);
        if (!fam || !name.includes(fam)) flags.push("doc_name_mismatch");
        if (ai.expiry && w.wwc_expiry && String(ai.expiry).slice(0, 10) !== String(w.wwc_expiry).slice(0, 10)) flags.push("doc_expiry_mismatch");
        if (ai.state && w.wwc_state && String(ai.state).toUpperCase() !== w.wwc_state) flags.push("doc_state_mismatch");
        if (ai.looks_edited) flags.push("doc_looks_edited");
      }
    }

    const uniq = [...new Set(flags)];
    const status = uniq.length ? "review" : "live";
    await admin.from("workers").update({ status, flags: uniq, checked_at: new Date().toISOString() }).eq("user_id", user.id).eq("status", "checking");
    if (status === "review") {
      const { data: admins } = await admin.from("admins").select("email");
      await sendEmail((admins ?? []).map((a: any) => a.email).filter(Boolean), "A support worker listing needs a quick look",
        emailHtml("A support worker listing needs a look", `<p>${esc(w.first_name)} in ${esc(w.suburb)} (${esc(w.state)}) didn't pass every automatic check.</p>
        <p>Flags: <b>${uniq.map(esc).join(", ")}</b></p><p><a href="${SITE}/app/#/admin" style="display:inline-block;background:#1f7a87;color:#fff;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:bold">Open the admin dashboard</a></p>`));
    }
    return json({ status, flags: uniq });
  }

  return json({ error: "Unknown action" }, 400);
});

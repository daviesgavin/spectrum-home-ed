// Spectrum Home Ed: keep the subscriptions table in sync with Stripe.
// Secrets: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, STRIPE_PRICES.
// Settings: turn OFF "Verify JWT with legacy secret" (Stripe calls this; the Stripe signature is checked instead).
// Stripe events to send: checkout.session.completed, invoice.paid, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted
import Stripe from "npm:stripe@22.6.2";
import { createClient } from "jsr:@supabase/supabase-js@2";

function firstKey(name: string) {
  try { const v = JSON.parse(Deno.env.get(name) ?? "{}"); return (Array.isArray(v) ? v[0] : Object.values(v)[0]) as string | undefined; } catch { return undefined; }
}

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { httpClient: Stripe.createFetchHttpClient() });
const crypto = Stripe.createSubtleCryptoProvider();
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || firstKey("SUPABASE_SECRET_KEYS")!);

function planFor(priceId?: string) {
  try {
    const prices: Record<string, string> = JSON.parse(Deno.env.get("STRIPE_PRICES") ?? "{}");
    const key = Object.keys(prices).find((k) => prices[k] === priceId);
    return key ? key.split("_")[0] : null; // "family" or "pro"
  } catch { return null; }
}

async function save(sub: any, fallbackUserId?: string | null) {
  const userId = sub.metadata?.user_id || fallbackUserId;
  if (!userId) { console.error("No user id on subscription", sub.id); return; }
  const item = sub.items?.data?.[0];
  const end = item?.current_period_end ?? sub.current_period_end;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  let email: string | null = null, addr: any = {};
  try { const c: any = await stripe.customers.retrieve(customerId); email = c.email ?? null; addr = c.address ?? {}; } catch { /* keep going */ }
  const { error } = await admin.from("subscriptions").upsert({
    email, country: addr.country ?? null, state: addr.state ?? null, city: addr.city ?? null,
    user_id: userId,
    status: sub.status,
    plan: planFor(item?.price?.id),
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    stripe_subscription_id: sub.id,
    updated_at: new Date().toISOString(),
  });
  if (error) console.error("Save failed", error);
}

// Refer a friend: the first time a referred friend pays, give the person who referred them one free month
async function rewardReferrer(friendId: string) {
  try {
    const { data: on } = await admin.from("app_settings").select("value").eq("key", "referrals_on").maybeSingle();
    if (on?.value !== true) return;
    const { data: ref } = await admin.from("referrals").select("referrer_id,status").eq("friend_id", friendId).maybeSingle();
    if (!ref || ref.status !== "signed_up") return;
    const { count } = await admin.from("referrals").select("friend_id", { count: "exact", head: true }).eq("referrer_id", ref.referrer_id).neq("status", "signed_up").gte("rewarded_at", new Date(Date.now() - 365 * 864e5).toISOString());
    if ((count ?? 0) >= 12) return; // at most 12 free months a year
    const { data: rs } = await admin.from("subscriptions").select("stripe_customer_id,status,plan").eq("user_id", ref.referrer_id).maybeSingle();
    const cents = rs?.plan === "pro" ? 3999 : 2499;
    if (rs?.stripe_customer_id && ["active", "trialing", "past_due"].includes(rs.status)) {
      await stripe.customers.createBalanceTransaction(rs.stripe_customer_id, { amount: -cents, currency: "aud", description: "Refer a friend: one free month" });
      await admin.from("referrals").update({ status: "rewarded", reward_cents: cents, rewarded_at: new Date().toISOString() }).eq("friend_id", friendId).eq("status", "signed_up");
    } else {
      await admin.from("referrals").update({ status: "reward_pending", reward_cents: cents, rewarded_at: new Date().toISOString() }).eq("friend_id", friendId).eq("status", "signed_up");
    }
  } catch (e) { console.error("Referral reward failed", e); }
}

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature");
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!sig || !secret) return new Response("Missing signature", { status: 400 });

  const body = await req.text();
  let event: any;
  try { event = await stripe.webhooks.constructEventAsync(body, sig, secret, undefined, crypto); }
  catch (e) { console.error("Bad signature", e); return new Response("Bad signature", { status: 400 }); }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object;
        if (s.mode === "subscription" && s.subscription) {
          const sub = await stripe.subscriptions.retrieve(typeof s.subscription === "string" ? s.subscription : s.subscription.id);
          await save(sub, s.client_reference_id || s.metadata?.user_id);
        }
        if (s.mode === "payment" && s.metadata?.kind === "topup" && s.payment_status === "paid") {
          const uid = s.metadata.user_id || s.client_reference_id;
          const credit = Number(s.metadata.credit_aud);
          if (uid && credit > 0) {
            const { error: e1 } = await admin.from("ai_credits").upsert({ id: s.id, parent_id: uid, pack: s.metadata.pack ?? null, amount_aud: credit, paid_cents: s.amount_total ?? null });
            if (e1) console.error("Credit save failed", e1);
            const a = s.customer_details?.address ?? {};
            const { error: e2 } = await admin.from("payments").upsert({ id: s.id, user_id: uid, amount_cents: s.amount_total ?? 0, currency: s.currency ?? "aud", plan: "topup",
              country: a.country ?? null, state: a.state ?? null, city: a.city ?? null, paid_at: new Date((s.created ?? Date.now() / 1000) * 1000).toISOString() });
            if (e2) console.error("Top-up payment save failed", e2);
          }
        }
        break;
      }
      case "invoice.paid": {
        const inv = event.data.object;
        if (!inv.amount_paid) break;
        const { data: subRow } = await admin.from("subscriptions").select("user_id").eq("stripe_customer_id", inv.customer).maybeSingle();
        const line = inv.lines?.data?.[0];
        const priceId = line?.pricing?.price_details?.price ?? line?.price?.id;
        const a = inv.customer_address ?? {};
        const { error } = await admin.from("payments").upsert({
          id: inv.id, user_id: subRow?.user_id ?? inv.parent?.subscription_details?.metadata?.user_id ?? null,
          amount_cents: inv.amount_paid, currency: inv.currency, plan: planFor(priceId),
          country: a.country ?? null, state: a.state ?? null, city: a.city ?? null,
          paid_at: new Date(((inv.status_transitions?.paid_at) ?? inv.created) * 1000).toISOString(),
        });
        if (error) console.error("Payment save failed", error);
        if (subRow?.user_id) await rewardReferrer(subRow.user_id);
        break;
      }
      case "customer.subscription.created": {
        const sb0 = event.data.object;
        if (sb0.trial_end && sb0.metadata?.user_id) {
          const { data: p } = await admin.from("referrals").select("friend_id").eq("referrer_id", sb0.metadata.user_id).eq("status", "reward_pending").limit(1);
          if (p?.length) await admin.from("referrals").update({ status: "reward_used" }).eq("friend_id", p[0].friend_id);
        }
        await save(sb0);
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await save(event.data.object);
        break;
    }
  } catch (e) {
    console.error("Webhook handling failed", e);
    return new Response("Handler error", { status: 500 });
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});

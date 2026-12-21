// Spectrum Home Ed: generate-plan's connections. Secrets needed (Edge Functions > Secrets): ANTHROPIC_API_KEY. Optional: ANTHROPIC_MODEL, DAILY_PLAN_LIMIT.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Optional settings, such as ANTHROPIC_MODEL or DAILY_PLAN_LIMIT
export const setting = (name: string) => Deno.env.get(name);

export function connect(req: Request) {
  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return { error: "The lesson planner isn't set up yet (missing ANTHROPIC_API_KEY secret)." };
  const url = Deno.env.get("SUPABASE_URL")!;
  // Works with both the legacy keys and the newer publishable/secret keys
  const firstKey = (name: string) => { try { const v = JSON.parse(Deno.env.get(name) ?? "{}"); return Array.isArray(v) ? v[0] : Object.values(v)[0]; } catch { return undefined; } };
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || (firstKey("SUPABASE_PUBLISHABLE_KEYS") as string);
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || (firstKey("SUPABASE_SECRET_KEYS") as string);
  if (!anon || !service) return { error: "Server keys are missing. Check the function's environment." };
  const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const admin = createClient(url, service);
  // Calls Claude with the stored key
  const claude = (init: RequestInit) => fetch("https://api.anthropic.com/v1/messages", {
    ...init, method: "POST", headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "content-type": "application/json" } });
  return { userClient, admin, hk: service, claude };
}

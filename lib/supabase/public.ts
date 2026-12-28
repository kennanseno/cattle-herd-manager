import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./env";

export function createSupabasePublicClient() {
  const config = getSupabasePublicConfig();
  if (!config) throw new Error("Supabase is not configured.");

  return createClient(config.url, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

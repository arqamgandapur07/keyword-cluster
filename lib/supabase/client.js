import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig } from "./config";

let client;
export function createClient() {
  const { url, key } = getSupabaseConfig();
  if (!client) client = createBrowserClient(url, key);
  return client;
}

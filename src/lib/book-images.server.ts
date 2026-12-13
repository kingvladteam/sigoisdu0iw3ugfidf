import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { downloadHostedBookImage } from "./book-image-access";

export async function publishedImageBooks() {
  const url = process.env['SUPABASE_URL'] || import.meta.env.VITE_SUPABASE_URL;
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'] || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Image catalog unavailable");
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
  const { data, error } = await client.from("books")
    .select("cover, gallery, hidden").eq("hidden", false).limit(1000);
  if (error) throw error;
  return data ?? [];
}

// Called only after the requested path matches a published catalog image.
export async function downloadAuthorizedBookImage(path: string, allowHostedFallback = true) {
  if (!process.env['SUPABASE_SERVICE_ROLE_KEY']) {
    return allowHostedFallback ? downloadHostedBookImage(path) : null;
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.storage.from("book-images").download(path);
  if (error) return null;
  return data;
}
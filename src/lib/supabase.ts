import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;

/** Acts as the signed-in person. Database rules decide what it can see. */
export async function db() {
  const jar = await cookies();
  return createServerClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => { try { all.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch { /* read-only during render; proxy.ts refreshes it */ } },
    },
  });
}

/** Skips all database rules. Only for setup, invites and signing file links, after checking access first. */
export function serviceDb() {
  return createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
}

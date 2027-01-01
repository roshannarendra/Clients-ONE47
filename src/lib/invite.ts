import "server-only";
import { createHash } from "node:crypto";
import { serviceDb } from "./supabase";

export const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Looks up a link that is still usable. Kept out of the actions folder so browsers cannot call it. */
export async function findInvite(token: string) {
  const s = serviceDb();
  const { data } = await s.from("invites").select("id, expires_at, accepted_at, revoked_at, profiles(id, user_id, full_name, email, active, role, agencies(name, logo_path), clients!profiles_client_fk(company, portal_active))").eq("token_hash", hash(token)).maybeSingle();
  const p = data?.profiles as unknown as { id: string; user_id: string | null; full_name: string; email: string; active: boolean; role: string; agencies: { name: string; logo_path: string | null }; clients: { company: string; portal_active: boolean } | null } | undefined;
  if (!data || !p || data.accepted_at || data.revoked_at || Date.parse(data.expires_at) < Date.now() || !p.active) return null;
  return { ...p, agency: p.agencies, client: p.clients, profileId: p.id, inviteId: data.id as string };
}


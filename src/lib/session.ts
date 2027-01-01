import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { db } from "./supabase";
import type { Agency, Client, Profile } from "./types";

export type Scope = {
  kind: "admin" | "portal"; base: string; me: Profile; agency: Agency;
  /** set when looking at one client */
  client?: Client; clientId?: string;
  /** staff looking at a client's portal */
  preview?: boolean;
  can: { manage: boolean; admin: boolean; approve: boolean; comment: boolean; download: boolean; reports: boolean };
};

export const session = cache(async () => {
  const s = await db();
  const { data: { user } } = await s.auth.getUser();
  if (!user) return null;
  const { data: me } = await s.from("profiles").select("*").eq("user_id", user.id).eq("is_current", true).maybeSingle<Profile>();
  if (!me || !me.active) return { user, me: null, agency: null };
  const { data: agency } = await s.from("agencies").select("*").eq("id", me.agency_id).single<Agency>();
  return { user, me, agency };
});

export const staffScope = cache(async (): Promise<Scope> => {
  const x = await session();
  if (!x) redirect("/login");
  if (!x.me || !x.agency) redirect("/no-access");
  if (x.me.role === "client") redirect("/");
  const admin = x.me.role === "super_admin";
  return { kind: "admin", base: "/admin", me: x.me, agency: x.agency, can: { manage: true, admin, approve: false, comment: true, download: true, reports: true } };
});

export const portalScope = cache(async (slug: string): Promise<Scope> => {
  const x = await session();
  if (!x) redirect(`/login?next=/portal/${encodeURIComponent(slug)}`);
  if (!x.me || !x.agency) redirect("/no-access");
  // The database only returns this row to the client it belongs to, or to their agency.
  const { data: client } = await (await db()).from("clients").select("*").eq("slug", slug).maybeSingle<Client>();
  if (!client) { if (x.me.role === "client") redirect("/"); notFound(); }
  const preview = x.me.role !== "client";
  return { kind: "portal", base: `/portal/${client.slug}`, me: x.me, agency: x.agency, client, clientId: client.id, preview,
    can: { manage: false, admin: false, approve: client.can_approve && !preview, comment: client.can_comment && !preview, download: client.can_download || preview, reports: client.can_see_reports || preview } };
});
export type Search = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "./supabase";

/** Marks one notification as read, then goes to what it is about. Links are written by the database, never by users. */
export async function openNote(req: NextRequest) {
  const s = await db(); const id = req.nextUrl.searchParams.get("id") ?? "";
  const { data } = /^[0-9a-f-]{36}$/i.test(id) ? await s.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).select("link").maybeSingle() : { data: null };
  const link = data?.link as string | undefined; const to = link && /^\/(admin|portal)\//.test(link) ? link : "/";
  return new NextResponse(null, { status: 307, headers: { Location: to, "Cache-Control": "no-store" } });
}

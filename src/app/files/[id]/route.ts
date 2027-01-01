import { NextResponse, type NextRequest } from "next/server";
import { db, serviceDb } from "@/lib/supabase";
import { session } from "@/lib/session";

// Files are never public. The row is read with the visitor's own permissions first, so
// another client's file simply does not exist for them. Then a 60-second link is made.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const x = await session();
  if (!x?.me || !/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("File not found", { status: 404 });
  const { data: f } = await (await db()).from("files").select("name, storage_path, external_url, clients(can_download)").eq("id", id).maybeSingle();
  if (!f) return new NextResponse("File not found", { status: 404 });
  const download = req.nextUrl.searchParams.has("download");
  const allowed = (f.clients as unknown as { can_download: boolean } | null)?.can_download;
  if (download && x.me.role === "client" && !allowed) return new NextResponse("Downloads are turned off for your account. Ask your account manager.", { status: 403 });
  const head = { "Cache-Control": "private, no-store" };
  if (f.external_url) return NextResponse.redirect(f.external_url, { headers: head });
  const { data, error } = await serviceDb().storage.from("client-files").createSignedUrl(f.storage_path!, 60, download ? { download: f.name } : undefined);
  if (error) return new NextResponse("This file is missing from storage.", { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: head });
}

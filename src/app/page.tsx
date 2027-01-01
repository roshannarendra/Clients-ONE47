import { redirect } from "next/navigation";
import { db, serviceDb } from "@/lib/supabase";
import { session } from "@/lib/session";
export default async function Home() {
  const x = await session();
  if (!x) { const { count } = await serviceDb().from("agencies").select("id", { count: "exact", head: true }); redirect(count === 0 ? "/setup" : "/login"); }
  if (!x.me) redirect("/no-access");
  if (x.me.role !== "client") redirect("/admin");
  const { data } = await (await db()).from("clients").select("slug").eq("id", x.me.client_id!).maybeSingle();
  redirect(data ? `/portal/${data.slug}` : "/no-access");
}

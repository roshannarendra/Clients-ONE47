import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { setup } from "@/actions/auth";
import { serviceDb } from "@/lib/supabase";
import { Gate } from "@/components/gate";
import { ActionForm, Field, Pick } from "@/components/ui";
export const metadata: Metadata = { title: "Set up" };
export const dynamic = "force-dynamic";
export default async function Page() {
  const { count, error } = await serviceDb().from("agencies").select("id", { count: "exact", head: true }).eq("is_demo", false);
  if (error) return <Gate title="Database not ready" sub="The portal reached Supabase, but the tables are missing. Run the migrations in the README, then reload this page." />;
  if (count) redirect("/login");
  return <Gate title="Set up your agency" sub="You only do this once. You will be the owner."><ActionForm action={setup} submit="Create portal"><Field label="Setup code" name="code" autoComplete="off" hint="The SETUP_CODE value from your hosting settings." /><Field label="Agency name" name="agency" defaultValue="ONE47" /><Field label="Your name" name="name" autoComplete="name" /><Field label="Email" name="email" type="email" autoComplete="email" /><Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." /><Pick label="Time zone" name="timezone" defaultValue="Asia/Kolkata" options={[...new Set(["Asia/Kolkata", ...Intl.supportedValuesOf("timeZone")])].map((t) => ({ value: t, label: t.replace(/_/g, " ") }))} /></ActionForm></Gate>;
}

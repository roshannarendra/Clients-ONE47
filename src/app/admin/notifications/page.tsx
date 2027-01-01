import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { NotificationsView } from "@/components/account";
export const metadata: Metadata = { title: "Notifications" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/notifications"; void sp; void path;
  return <><NotificationsView scope={scope} /></>;
}

import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { AccountView } from "@/components/account";
export const metadata: Metadata = { title: "Account" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/account"; void sp; void path;
  return <><AccountView scope={scope} /></>;
}

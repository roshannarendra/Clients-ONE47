import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { AccountView } from "@/components/account";
export const metadata: Metadata = { title: "Account" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/account`; void sp; void path;
  return <><AccountView scope={scope} /></>;
}

import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { ApprovalsView } from "@/views/approvals";
export const metadata: Metadata = { title: "Approvals" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/approvals`; void sp; void path;
  return <><PageHead title="Approvals" sub="Review finished work and tell us what to change." /><ApprovalsView scope={scope} /></>;
}

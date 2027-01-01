import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { ApprovalsView } from "@/views/approvals";
export const metadata: Metadata = { title: "Approvals" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/approvals"; void sp; void path;
  return <><PageHead title="Approvals" /><ApprovalsView scope={scope} /></>;
}

import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { UpdatesView } from "@/views/updates";
export const metadata: Metadata = { title: "Updates" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/updates`; void sp; void path;
  return <><PageHead title="Updates" sub="Progress notes from the team, newest first." /><UpdatesView scope={scope} sp={sp} path={path} /></>;
}

import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { TimelineView } from "@/views/timeline";
export const metadata: Metadata = { title: "Timeline" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/timeline`; void sp; void path;
  return <><PageHead title="Timeline" sub="Your projects lined up against today, with each stage below." /><TimelineView scope={scope} sp={sp} path={path} /></>;
}

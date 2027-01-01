import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { FilesView } from "@/views/files";
export const metadata: Metadata = { title: "Files" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/files`; void sp; void path;
  return <><PageHead title="Files" sub="Everything we have shared with you, sorted by project." /><FilesView scope={scope} sp={sp} path={path} /></>;
}

import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { MessagesView } from "@/views/messages";
export const metadata: Metadata = { title: "Messages" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/messages`; void sp; void path;
  return <><PageHead title="Messages" /><MessagesView scope={scope} sp={sp} /></>;
}

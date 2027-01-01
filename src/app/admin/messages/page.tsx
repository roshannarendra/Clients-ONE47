import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { MessagesView } from "@/views/messages";
export const metadata: Metadata = { title: "Messages" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/messages"; void sp; void path;
  return <><PageHead title="Messages" /><MessagesView scope={scope} sp={sp} /></>;
}

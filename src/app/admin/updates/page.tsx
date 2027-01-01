import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { UpdatesView } from "@/views/updates";
import { UpdateForm } from "@/components/forms";
export const metadata: Metadata = { title: "Updates" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/updates"; void sp; void path;
  return <><PageHead title="Updates" sub="Clients see these in their portal as soon as you publish."><UpdateForm /></PageHead><UpdatesView scope={scope} sp={sp} path={path} /></>;
}

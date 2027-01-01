import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { TimelineView } from "@/views/timeline";
import { ProjectForm } from "@/components/forms";
export const metadata: Metadata = { title: "Projects" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/projects"; void sp; void path;
  return <><PageHead title="Projects"><ProjectForm tz={scope.agency.timezone} /></PageHead><TimelineView scope={scope} sp={sp} path={path} link={(p) => `/admin/projects/${p.id}`} /></>;
}

import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { TasksView } from "@/views/tasks";
export const metadata: Metadata = { title: "Tasks" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/tasks`; void sp; void path;
  return <><PageHead title="Tasks" sub="Everything we are doing for you, and when it is due." /><TasksView scope={scope} sp={sp} path={path} /></>;
}

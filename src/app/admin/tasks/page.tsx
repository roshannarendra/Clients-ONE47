import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { TasksView } from "@/views/tasks";
import { TaskForm } from "@/components/forms";
export const metadata: Metadata = { title: "Tasks" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/tasks"; void sp; void path;
  return <><PageHead title="Tasks"><TaskForm tz={scope.agency.timezone} /></PageHead><TasksView scope={scope} sp={sp} path={path} /></>;
}

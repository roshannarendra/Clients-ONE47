import type { Metadata } from "next";
import { portalScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { CalendarView } from "@/views/calendar";
export const metadata: Metadata = { title: "Calendar" };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Search> }) {
  const scope = await portalScope((await params).slug); const sp = await searchParams; const path = `${scope.base}/calendar`; void sp; void path;
  return <><PageHead title="Calendar" /><CalendarView scope={scope} sp={sp} path={path} /></>;
}

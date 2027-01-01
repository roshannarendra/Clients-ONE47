import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { CalendarView } from "@/views/calendar";
import { EventForm } from "@/components/forms";
export const metadata: Metadata = { title: "Calendar" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/calendar"; void sp; void path;
  return <><PageHead title="Calendar"><EventForm agency={scope.agency} /></PageHead><CalendarView scope={scope} sp={sp} path={path} /></>;
}

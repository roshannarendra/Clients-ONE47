import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { Download } from "lucide-react";
import { ReportsView } from "@/views/reports";
import { clients, opts } from "@/lib/data";
import { one } from "@/lib/session";
import { Filters } from "@/components/ui";
export const metadata: Metadata = { title: "Reports" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/reports"; void path; const pick = (await clients()).find((c) => c.id === one(sp.client))?.id;
  return <><PageHead title="Reports"><Filters fields={[{ name: "client", label: "All clients", options: opts(await clients()) }]} /><a className="btn btn-main" href={`/reports/pdf${pick ? `?client=${pick}` : ""}`}><Download size={17} />Export PDF</a></PageHead><ReportsView scope={{ ...scope, clientId: pick }} /></>;
}

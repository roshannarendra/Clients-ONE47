import type { Metadata } from "next";
import { Download } from "lucide-react";
import { portalScope } from "@/lib/session";
import { Empty, PageHead } from "@/components/bits";
import { ReportsView } from "@/views/reports";
export const metadata: Metadata = { title: "Reports" };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const scope = await portalScope((await params).slug);
  if (!scope.can.reports) return <div className="card"><Empty title="Reports are turned off">Ask your account manager if you need them.</Empty></div>;
  return <><PageHead title="Reports"><a className="btn btn-main" href={`/reports/pdf?client=${scope.clientId}`}><Download size={17} />Download PDF</a></PageHead><ReportsView scope={scope} /></>;
}

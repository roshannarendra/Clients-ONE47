import type { Metadata } from "next";
import { staffScope, type Search } from "@/lib/session";
import { PageHead } from "@/components/bits";
import { FilesView } from "@/views/files";
import { FileForm } from "@/components/forms";
export const metadata: Metadata = { title: "Files" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(); const sp = await searchParams; const path = "/admin/files"; void sp; void path;
  return <><PageHead title="Files"><FileForm /></PageHead><FilesView scope={scope} sp={sp} path={path} /></>;
}

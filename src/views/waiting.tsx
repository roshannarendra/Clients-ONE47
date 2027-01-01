import Link from "next/link";
import { db } from "@/lib/supabase";
import { clients, rows } from "@/lib/data";
import { fmtDay, dayIn } from "@/lib/format";
import type { Scope } from "@/lib/session";
import type { FileRow, Task } from "@/lib/types";
import { Card } from "@/components/bits";
export async function ApprovalRow({ scope }: { scope: Scope }) {
  const s = await db(); const [t, f, cs] = await Promise.all([s.from("task_rows").select("*").eq("status", "awaiting_approval").order("due_date").limit(5).then((r) => rows<Task>(r)), s.from("files").select("*").eq("approval", "pending").is("task_id", null).order("created_at").limit(5).then((r) => rows<FileRow>(r)), clients()]); const cn = new Map(cs.map((c) => [c.id, c.company]));
  const list = [...t.map((x) => ({ id: x.id, c: x.client_id, title: x.title, note: x.due_date ? `Due ${fmtDay(x.due_date)}` : "" })), ...f.map((x) => ({ id: x.id, c: x.client_id, title: x.name, note: `Shared ${fmtDay(dayIn(scope.agency.timezone, x.created_at))}` }))].slice(0, 6);
  return <Card title="Waiting for clients" action={<Link className="link text-sm" href="/admin/approvals">See all</Link>}>{list.length ? <ul>{list.map((x) => <li key={x.id} className="flex items-center justify-between gap-4 border-t border-wash py-3 first:border-0"><span><span className="font-medium">{x.title}</span><span className="block text-sm text-muted">{cn.get(x.c)}</span></span><span className="text-sm">{x.note}</span></li>)}</ul> : <p className="text-muted">No approvals are pending.</p>}</Card>;
}

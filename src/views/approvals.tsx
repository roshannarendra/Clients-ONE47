import Link from "next/link";
import { db } from "@/lib/supabase";
import { clients, only, people, projects, rows } from "@/lib/data";
import { fmtDay, fmtTime } from "@/lib/format";
import type { Scope } from "@/lib/session";
import type { FileRow, Task } from "@/lib/types";
import { Badge, Card, Empty } from "@/components/bits";
import { FileButtons, FileGlyph } from "@/components/files";
import { Review } from "@/components/review";

export type ReviewRow = { id: string; client_id: string; task_id: string | null; file_id: string | null; subject: string; decision: "approved" | "revision" | "feedback"; note: string | null; author_id: string | null; created_at: string };
export async function ApprovalsView({ scope }: { scope: Scope }) {
  const s = await db();
  const [tasks, files, history, who, ps, cs] = await Promise.all([only(s.from("task_rows").select("*").eq("status", "awaiting_approval").order("due_date"), scope.clientId).then((r) => rows<Task>(r)), only(s.from("files").select("*").eq("approval", "pending").order("created_at"), scope.clientId).then((r) => rows<FileRow>(r)),
    only(s.from("reviews").select("*").order("created_at", { ascending: false }).limit(60), scope.clientId).then((r) => rows<ReviewRow>(r)), people(), projects(scope.clientId), scope.clientId ? [] : clients()]);
  const pn = new Map(ps.map((p) => [p.id, p.name])), cn = new Map(cs.map((c) => [c.id, c.company])); const ids = new Set(tasks.map((t) => t.id));
  const items = [...tasks.map((t) => ({ id: t.id, client: t.client_id, title: t.title, text: t.description, project: t.project_id, due: t.due_date, overdue: t.overdue, task: true, files: files.filter((f) => f.task_id === t.id) })), ...files.filter((f) => !f.task_id || !ids.has(f.task_id)).map((f) => ({ id: f.id, client: f.client_id, title: f.name, text: f.description, project: f.project_id, due: null, overdue: false, task: false, files: [f] }))];
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div className="grid gap-4"><h2 className="text-lg">{scope.kind === "portal" ? "Waiting for you" : "Waiting for clients"}</h2>
        {!items.length && <div className="card"><Empty title="Nothing waiting for approval">{scope.can.manage ? "Set a task to Awaiting client approval, or ask for approval when sharing a file." : "We will notify you when something is ready to review."}</Empty></div>}
        {items.map((i) => <article key={i.id} className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-xl">{i.task ? <Link scroll={false} className="hover:underline" href={`${scope.base}/tasks?view=approval&task=${i.id}`}>{i.title}</Link> : i.title}</h3>{i.overdue ? <Badge tone="red">Overdue, {fmtDay(i.due)}</Badge> : i.due && <span className="text-sm text-muted">Due {fmtDay(i.due)}</span>}</div>
          <p className="text-sm text-muted">{cn.size ? `${cn.get(i.client)}: ` : ""}{i.project ? pn.get(i.project) : "Whole account"}</p>{i.text && <p className="mt-3 max-w-[65ch] text-[#33375a]">{i.text}</p>}
          {i.files.length > 0 && <ul className="mt-4 grid gap-2">{i.files.map((f) => <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-paper p-2 pr-3"><FileGlyph f={f} /><span className="min-w-0 flex-1 truncate font-medium">{f.name}</span><FileButtons f={f} download={scope.can.download} /></li>)}</ul>}
          {scope.kind === "portal" && <div className="mt-5">{scope.preview ? <p className="text-sm text-muted">The client sees Approve, Request revision and Leave feedback here.</p> : <Review {...(i.task ? { taskId: i.id } : { fileId: i.id })} canApprove={scope.can.approve} canComment={scope.can.comment} />}</div>}
        </article>)}</div>
      <Card title="History">{history.length ? <ol className="grid gap-4">{history.map((h) => <li key={h.id} className="border-t border-wash pt-4 first:border-0 first:pt-0"><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{h.subject}</span><Badge tone={h.decision === "approved" ? "green" : h.decision === "revision" ? "orange" : "blue"}>{h.decision === "approved" ? "Approved" : h.decision === "revision" ? "Revision requested" : "Feedback"}</Badge></div>{h.note && <p className="mt-1 whitespace-pre-wrap text-[#33375a]">{h.note}</p>}<p className="mt-1 text-sm text-muted">{cn.size ? `${cn.get(h.client_id)}. ` : ""}{(h.author_id && who.get(h.author_id)?.full_name) || "Former contact"}, {fmtTime(h.created_at, scope.agency.timezone)}</p></li>)}</ol> : <p className="text-muted">Every approval and revision is recorded here.</p>}</Card>
    </div>
  );
}

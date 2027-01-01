import Link from "next/link";
import { db } from "@/lib/supabase";
import { clients, only, opts, PAGE, people, projects, rows, stats, sum, team } from "@/lib/data";
import { fmtDay, fmtDate, fmtTime } from "@/lib/format";
import { one, type Scope, type Search } from "@/lib/session";
import { PRIORITY, STATUS, type Comment, type FileRow, type Priority, type Status, type Task } from "@/lib/types";
import { deleteTask, setTaskStatus } from "@/actions/work";
import { ApprovalBadge, Avatar, Badge, Empty, href, Pager, PriorityMark, StatusBadge, Tabs } from "@/components/bits";
import { Delete, FileForm, TaskForm } from "@/components/forms";
import { FileButtons, FileGlyph } from "@/components/files";
import { Notes, Talk } from "@/components/talk";
import { Filters, Sheet, StatusPicker } from "@/components/ui";
import { Review } from "@/components/review";

const from = (r: Record<string, string>) => Object.entries(r).map(([value, label]) => ({ value, label }));
const VIEWS = [["ongoing", "Ongoing", "ongoing"], ["upcoming", "Upcoming", "upcoming"], ["approval", "Pending approval", "awaiting"], ["delayed", "Delayed", "overdue"], ["completed", "Recently completed", "completed"], ["all", "All tasks", "total"]] as const;
const NONE: Record<string, [string, string]> = { ongoing: ["Nothing in progress right now", "Work appears here as soon as it starts."], upcoming: ["Nothing scheduled", "Planned work will show here with its dates."], approval: ["Nothing waiting for approval", "Finished work that needs a decision will show here."], delayed: ["Nothing is late", "Any task that passes its deadline will show here."], completed: ["Nothing completed yet", "Finished work will show here, newest first."], all: ["No tasks yet", "Tasks will show here once they are added."] };

export async function TasksView({ scope, sp, path, projectId }: { scope: Scope; sp: Search; path: string; projectId?: string }) {
  const view = VIEWS.some((v) => v[0] === one(sp.view)) ? one(sp.view) : projectId ? "all" : "ongoing"; const page = Math.max(1, parseInt(one(sp.page)) || 1);
  const s = await db(); const today = { ascending: true, nullsFirst: false };
  let q = only(s.from("task_rows").select("*"), scope.clientId);
  const pid = projectId ?? one(sp.project);
  if (view === "ongoing") q = q.eq("is_ongoing", true); if (view === "upcoming") q = q.eq("is_upcoming", true); if (view === "approval") q = q.eq("status", "awaiting_approval"); if (view === "delayed") q = q.eq("overdue", true); if (view === "completed") q = q.eq("status", "completed");
  const uuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
  if (uuid(pid)) q = q.eq("project_id", pid);
  if (one(sp.status) in STATUS) q = q.eq("status", one(sp.status)); if (one(sp.priority) in PRIORITY) q = q.eq("priority", one(sp.priority));
  if (/^\d{4}-\d\d-\d\d$/.test(one(sp.from))) q = q.gte("due_date", one(sp.from)); if (/^\d{4}-\d\d-\d\d$/.test(one(sp.to))) q = q.lte("due_date", one(sp.to));
  if (!scope.clientId && uuid(one(sp.client))) q = q.eq("client_id", one(sp.client)); if (scope.can.manage && uuid(one(sp.who))) q = q.eq("assignee_id", one(sp.who));
  if (one(sp.q)) q = q.ilike("title", `%${one(sp.q).replace(/[%_\\]/g, "\\$&").slice(0, 80)}%`);
  q = view === "completed" ? q.order("completed_at", { ascending: false }) : (view === "all" ? q.order("completed_at", { ascending: false, nullsFirst: true }) : q).order("due_date", today);
  const [list, who, ps, cs, st, tm] = await Promise.all([q.order("id").range((page - 1) * PAGE, page * PAGE).then((r) => rows<Task>(r)), people(), projects(scope.clientId), scope.clientId ? [] : clients(), stats(scope.clientId), scope.can.manage ? team() : []]);
  const totals = sum(projectId ? st.filter((x) => x.project_id === projectId) : st); const pn = new Map(ps.map((p) => [p.id, p.name])), cn = new Map(cs.map((c) => [c.id, c.company]));
  const shown = list.slice(0, PAGE); const filtered = ["q", "project", "status", "priority", "from", "to", "client", "who"].some((k) => one(sp[k]));
  const open = (t: Task) => href(path, sp, { task: t.id });
  return (
    <>
      <Tabs label="Task views" active={view} items={VIEWS.map(([id, label, key]) => ({ id, label, count: totals[key], href: href(path, sp, { view: id, page: null, status: null, task: null }) }))} />
      <div className="mb-4"><Filters search="Search tasks" fields={[
        ...(!scope.clientId ? [{ name: "client", label: "Any client", options: opts(cs) }] : []), ...(!projectId ? [{ name: "project", label: "Any project", options: ps.map((p) => ({ value: p.id, label: scope.clientId ? p.name : `${cn.get(p.client_id)}: ${p.name}` })) }] : []),
        ...(view === "all" || view === "delayed" ? [{ name: "status", label: "Any status", options: from(STATUS) }] : []), { name: "priority", label: "Any priority", options: from(PRIORITY) }, ...(scope.can.manage ? [{ name: "who", label: "Anyone", options: opts(tm) }] : []),
        { name: "from", label: "Due from", type: "date" as const }, { name: "to", label: "Due to", type: "date" as const }]} /></div>
      <div className="card overflow-hidden">
        {!shown.length ? (filtered ? <Empty title="No tasks match these filters">Clear a filter to see more.</Empty> : <Empty title={NONE[view][0]} action={scope.can.manage ? <TaskForm clientId={scope.clientId} projectId={projectId} tz={scope.agency.timezone} /> : undefined}>{NONE[view][1]}</Empty>) : <>
          <table className="hidden w-full lg:table"><thead><tr>{["Task", "Status", "Priority", "Assigned to", view === "completed" ? "Completed" : "Due"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>{shown.map((t) => { const a = t.assignee_id ? who.get(t.assignee_id) : null; return <tr key={t.id} className="hover:bg-paper"><td className="td"><Link href={open(t)} scroll={false} className="font-medium hover:underline">{t.title}</Link><span className="block text-sm text-muted">{cn.size ? `${cn.get(t.client_id)}: ` : ""}{pn.get(t.project_id)}</span></td><td className="td"><StatusBadge s={t.status} /></td><td className="td"><PriorityMark p={t.priority} /></td><td className="td whitespace-nowrap">{a ? <span className="inline-flex items-center gap-2"><Avatar name={a.full_name} size={26} />{a.full_name}</span> : <span className="text-muted">No one yet</span>}</td><td className="td whitespace-nowrap"><Due t={t} /></td></tr>; })}</tbody></table>
          <ul className="lg:hidden">{shown.map((t) => <li key={t.id} className="border-t border-wash first:border-0"><Link href={open(t)} scroll={false} className="grid gap-2 px-5 py-4"><span><span className="font-medium">{t.title}</span><span className="block text-sm text-muted">{cn.size ? `${cn.get(t.client_id)}: ` : ""}{pn.get(t.project_id)}</span></span><span className="flex flex-wrap items-center gap-x-4 gap-y-2"><StatusBadge s={t.status} /><PriorityMark p={t.priority} /><Due t={t} /></span></Link></li>)}</ul>
        </>}
        <Pager page={page} more={list.length > PAGE} path={path} sp={sp} />
      </div>
      {uuid(one(sp.task)) && <TaskSheet scope={scope} id={one(sp.task)} />}
    </>
  );
}
export const Due = ({ t }: { t: Task }) => t.status === "completed" ? <span className="text-sm text-muted">Done {fmtDay(t.completed_at)}</span> : t.overdue ? <Badge tone="red">Overdue, {fmtDay(t.due_date)}</Badge> : <span className="text-sm">{t.due_date ? fmtDay(t.due_date) : "No date"}</span>;

export async function TaskSheet({ scope, id }: { scope: Scope; id: string }) {
  const s = await db();
  const { data: t } = await only(s.from("task_rows").select("*").eq("id", id), scope.clientId).maybeSingle<Task>();
  if (!t) return <Sheet title="Task"><Empty title="This task is not available">It may have been deleted.</Empty></Sheet>;
  const [who, ps, files, talk, notes] = await Promise.all([people(), projects(t.client_id), s.from("files").select("*").eq("task_id", id).order("created_at").then((r) => rows<FileRow>(r)), s.from("comments").select("*").eq("task_id", id).order("created_at").then((r) => rows<Comment>(r)),
    scope.can.manage ? s.from("internal_notes").select("*").eq("task_id", id).order("created_at").then((r) => rows<{ id: string; body: string; author_id: string; created_at: string }>(r)) : []]);
  const a = t.assignee_id ? who.get(t.assignee_id) : null; const p = ps.find((x) => x.id === t.project_id);
  const facts: [string, React.ReactNode][] = [["Project", p?.name], ["Category", t.category ?? "None"], ["Assigned to", a?.full_name ?? "No one yet"], ["Priority", <PriorityMark key="p" p={t.priority} />], ["Created", fmtTime(t.created_at, scope.agency.timezone)], ["Start date", fmtDate(t.start_date)], ["Due date", fmtDate(t.due_date)], ["Last changed", fmtTime(t.updated_at, scope.agency.timezone)]];
  const H = ({ children, action }: { children: string; action?: React.ReactNode }) => <div className="mb-3 mt-8 flex items-center justify-between"><h3 className="text-lg">{children}</h3>{action}</div>;
  return (
    <Sheet title={t.title}>
      <div className="flex flex-wrap items-center gap-2">{scope.can.manage ? <StatusPicker value={t.status} options={from(STATUS)} save={setTaskStatus.bind(null, t.id)} /> : <StatusBadge s={t.status as Status} />}{t.overdue && <Badge tone="red">Overdue</Badge>}</div>
      <h2 className="mt-4 text-2xl">{t.title}</h2>{t.description && <p className="mt-2 whitespace-pre-wrap text-[#33375a]">{t.description}</p>}
      {scope.can.manage && <div className="mt-4 flex items-center gap-2"><TaskForm task={t} tz={scope.agency.timezone} /><Delete what="task" name={t.title} run={deleteTask.bind(null, t.id)} body="Its comments and notes go with it. Attached files stay in Files." /></div>}
      {t.status === "awaiting_approval" && !scope.can.manage && <div className="mt-5 rounded-2xl border border-line bg-paper p-4"><p className="mb-3 font-medium">This is ready for your decision</p><Review taskId={t.id} canApprove={scope.can.approve} canComment={scope.can.comment} />{scope.preview && <p className="text-sm text-muted">The client sees their approval buttons here.</p>}</div>}
      <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5">{facts.map(([k, v]) => <div key={k}><dt className="text-sm text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
      <H action={scope.can.manage ? <FileForm clientId={t.client_id} projectId={t.project_id} taskId={t.id} small /> : undefined}>Attachments</H>
      {files.length ? <ul className="grid gap-2">{files.map((f) => <li key={f.id} className="flex items-center gap-3"><FileGlyph f={f} /><span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.name}</span><ApprovalBadge a={f.approval} /></span><FileButtons f={f} download={scope.can.download} /></li>)}</ul> : <p className="text-muted">No files attached.</p>}
      <H>Comments</H><Talk scope={scope} list={talk} target={{ client_id: t.client_id, task_id: t.id }} empty="No comments yet." />
      {scope.can.manage && <><H>Internal notes</H><Notes scope={scope} list={notes} clientId={t.client_id} taskId={t.id} /></>}
    </Sheet>
  );
}
export type { Priority };

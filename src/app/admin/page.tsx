import Link from "next/link";
import { Check } from "lucide-react";
import { db } from "@/lib/supabase";
import { clients, people, projects, rows, stats, sum } from "@/lib/data";
import { dayIn, fmtDate } from "@/lib/format";
import { staffScope, type Scope } from "@/lib/session";
import type { Task } from "@/lib/types";
import { openDemo } from "@/actions/work";
import { Badge, Card, Empty, PageHead, PriorityMark } from "@/components/bits";
import { ClientForm, ProjectForm, TaskForm } from "@/components/forms";
import { Act } from "@/components/ui";
import { Track } from "@/components/track";
import { ApprovalRow } from "@/views/waiting";
import { ActivityFeed } from "@/views/messages";
import { Due } from "@/views/tasks";
import { trackItems } from "@/views/timeline";

export default async function Page() {
  const scope = await staffScope(), tz = scope.agency.timezone, today = dayIn(tz), s = await db();
  const [cs, st, ps, items, late, mine] = await Promise.all([clients(), stats(), projects(), trackItems(), s.from("task_rows").select("*").eq("overdue", true).order("due_date").limit(6).then((r) => rows<Task>(r)), s.from("task_rows").select("*").eq("assignee_id", scope.me.id).neq("status", "completed").order("due_date").limit(6).then((r) => rows<Task>(r))]);
  const n = sum(st); const cn = new Map(cs.map((c) => [c.id, c.company])), pn = new Map(ps.map((p) => [p.id, p.name]));
  const List = ({ list, none }: { list: Task[]; none: string }) => list.length ? <ul>{list.map((t) => <li key={t.id} className="border-t border-wash first:border-0"><Link className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:underline" href={`/admin/tasks?view=all&task=${t.id}`}><span><span className="font-medium">{t.title}</span><span className="block text-sm text-muted">{cn.get(t.client_id)}: {pn.get(t.project_id)}</span></span><span className="flex items-center gap-4"><PriorityMark p={t.priority} /><Due t={t} /></span></Link></li>)}</ul> : <p className="text-muted">{none}</p>;
  const figures: [string, number, string][] = [["Clients", cs.length, "clients"], ["Active projects", n.active, "projects"], ["In progress", n.ongoing, "tasks?view=ongoing"], ["Awaiting approval", n.awaiting, "approvals"], ["Overdue", n.overdue, "tasks?view=delayed"], ["Completed", n.completed, "tasks?view=completed"]];
  return (
    <><PageHead title="Overview" sub={fmtDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}>{cs.length > 0 && <ProjectForm quiet tz={tz} />}<TaskForm tz={tz} /></PageHead>
      <div className="grid gap-5">
        {scope.can.admin && !scope.agency.is_demo && <Start scope={scope} />}
        {items.length > 0 && <section className="rounded-3xl bg-navy p-5 sm:p-7"><Track items={items.slice(0, 8)} today={today} link={(p) => `/admin/projects/${p.id}`} />{items.length > 8 && <Link href="/admin/projects" className="mt-4 inline-block font-bold text-lime hover:underline">See all {items.length} projects</Link>}</section>}
        {cs.length > 0 && <ul className="card grid grid-cols-2 overflow-hidden sm:grid-cols-3 xl:grid-cols-6">{figures.map(([k, v, to]) => <li key={k} className="-ml-px -mt-px border-l border-t border-wash"><Link href={`/admin/${to}`} className="block h-full p-5 hover:bg-paper"><span className={`block font-display text-3xl font-semibold tabular-nums ${k === "Overdue" && v ? "text-bad" : ""}`}>{v}</span><span className="text-sm text-muted">{k}</span></Link></li>)}</ul>}
        {cs.length > 0 && <div className="grid items-start gap-5 xl:grid-cols-2"><Card title="Overdue" action={n.overdue > 6 ? <Link className="link text-sm" href="/admin/tasks?view=delayed">See all</Link> : undefined}><List list={late} none="Nothing is late." /></Card><ApprovalRow scope={scope} /><Card title="Assigned to you"><List list={mine} none="No open tasks are assigned to you." /></Card><Card title="Latest activity"><ActivityFeed scope={scope} limit={8} /></Card></div>}
        {!cs.length && !scope.can.admin && <div className="card"><Empty title="No clients yet">The owner adds clients. Their projects will show here.</Empty></div>}
      </div></>);
}
/** First-run checklist. Disappears once every step is done. */
async function Start({ scope }: { scope: Scope }) {
  const s = await db(); const count = async (q: PromiseLike<{ count: number | null }>) => ((await q).count ?? 0) > 0; const head = { count: "exact" as const, head: true };
  const [cs, who, ps, tasks, stones, sent, joined] = await Promise.all([clients(), people(), projects(), count(s.from("tasks").select("id", head)), count(s.from("milestones").select("id", head)), count(s.from("invites").select("id", head)), count(s.from("profiles").select("id", head).eq("role", "client").not("user_id", "is", null))]);
  const a = scope.agency; const first = cs[0] ? `/admin/clients/${cs[0].id}?tab=access` : "/admin/clients";
  const steps: [string, boolean, string][] = [["Complete your agency profile", Boolean(a.website && a.email), "/admin/settings"], ["Add your logo", Boolean(a.logo_path), "/admin/settings"], ["Add team members", [...who.values()].filter((p) => p.role !== "client").length > 1, "/admin/team"], ["Create a client", cs.length > 0, "/admin/clients"], ["Create a project", ps.length > 0, "/admin/projects"], ["Add tasks and milestones", tasks && stones, "/admin/projects"], ["Generate a portal link", sent, first], ["Client signs in", joined, first]];
  const done = steps.filter((x) => x[1]).length, next = steps.findIndex((x) => !x[1]); if (done === steps.length) return null;
  return (
    <Card title="Get your portal ready" action={<Badge>{done} of {steps.length} done</Badge>}><ol className="grid gap-x-8 sm:grid-cols-2">{steps.map(([label, ok, to], i) => <li key={label}><Link href={to} className="flex items-center gap-3 rounded-xl py-2 hover:underline"><span className={`grid size-7 flex-none place-items-center rounded-full text-sm font-bold ${ok ? "bg-navy text-lime" : i === next ? "bg-lime text-navy" : "bg-wash text-muted"}`}>{ok ? <Check size={15} /> : i + 1}</span><span className={ok ? "text-muted" : "font-medium"}>{label}{ok && <span className="sr-only"> (done)</span>}</span></Link></li>)}</ol>
      {!cs.length && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-wash pt-4"><ClientForm /><Act run={openDemo}>Look around with demo data</Act></div>}</Card>);
}

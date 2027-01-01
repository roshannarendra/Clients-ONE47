import { report } from "@/lib/report";
import { clients } from "@/lib/data";
import { fmtDay } from "@/lib/format";
import type { Scope } from "@/lib/session";
import { Card, Empty } from "@/components/bits";
import { Monthly } from "@/components/charts";
import { Progress } from "@/components/track";
import { ProjectBadge } from "./timeline";

export const Figures = ({ items }: { items: [string, React.ReactNode, string?][] }) => <dl className="card grid grid-cols-2 overflow-hidden sm:grid-cols-3">{items.map(([k, v, h]) => <div key={k} className="-ml-px -mt-px border-l border-t border-wash p-5"><dt className="text-sm text-muted">{k}</dt><dd className="font-display text-3xl font-semibold tabular-nums">{v}</dd>{h && <dd className="text-sm text-muted">{h}</dd>}</div>)}</dl>;
export async function ReportsView({ scope }: { scope: Scope }) {
  const [r, cs] = await Promise.all([report(scope.agency.timezone, scope.clientId), scope.clientId ? [] : clients()]); const cn = new Map(cs.map((c) => [c.id, c.company])); const m = r.milestones;
  const kept = m.onTime + m.late + m.delayed;
  return (
    <div className="grid gap-5">
      <Figures items={[["Task completion rate", `${r.total.progress}%`, `${r.total.completed} of ${r.total.total} tasks`], ["In progress", r.total.ongoing], ["Overdue", r.total.overdue], ["Deliverables approved", r.files.approved, `${r.files.shared} ${r.files.shared === 1 ? "file" : "files"} shared`], ["Milestones on time", kept ? `${Math.round((m.onTime / kept) * 100)}%` : "None due", `${m.onTime} on time, ${m.late} finished late, ${m.delayed} delayed`], ["Milestones ahead", m.upcoming]]} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Tasks completed by month"><Monthly data={r.months} /></Card>
        <Card title="Project progress">{r.projects.length ? <ul className="grid gap-5">{r.projects.map((p) => <li key={p.id}><div className="mb-1 flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{cn.size ? `${cn.get(p.client_id)}: ` : ""}{p.name}</span><span className="flex items-center gap-2 text-sm text-muted">Due {fmtDay(p.due_date)}<ProjectBadge s={p.status} /></span></div><Progress value={p.stat.progress} done={p.stat.completed} total={p.stat.total} label={p.name} /></li>)}</ul> : <Empty title="No projects yet" />}</Card>
      </div>
    </div>
  );
}

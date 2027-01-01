import Link from "next/link";
import { Check, RotateCcw } from "lucide-react";
import { clients, milestones, projects, stats } from "@/lib/data";
import { dayIn, fmtDate } from "@/lib/format";
import { one, type Scope, type Search } from "@/lib/session";
import { PROJECT_STATUS, type Milestone, type Project } from "@/lib/types";
import { deleteMilestone, toggleMilestone } from "@/actions/work";
import { Badge, Card, Empty, Tabs } from "@/components/bits";
import { Delete, MilestoneForm, ProjectForm } from "@/components/forms";
import { Progress, Steps, Track } from "@/components/track";
import { Act } from "@/components/ui";

export async function trackItems(clientId?: string, all = false) {
  const [ps, ms, st, cs] = await Promise.all([projects(clientId), milestones(clientId), stats(clientId), clientId ? [] : clients()]); const c = new Map(cs.map((x) => [x.id, x.company]));
  return ps.filter((p) => all || p.status !== "completed").map((project) => ({ project, client: c.get(project.client_id), progress: st.find((s) => s.project_id === project.id)?.progress ?? 0, milestones: ms.filter((m) => m.project_id === project.id) }));
}
export const milestoneActions = (scope: Scope, today: string) => scope.can.manage ? function MilestoneTools(m: Milestone) { return <span className="flex"><Act run={toggleMilestone.bind(null, m.id, m.completed_on ? null : today)} className="icon-btn" label={m.completed_on ? `Reopen ${m.title}` : `Mark ${m.title} complete`}>{m.completed_on ? <RotateCcw size={16} /> : <Check size={18} />}</Act><MilestoneForm milestone={m} projectId={m.project_id} /><Delete what="milestone" name={m.title} run={deleteMilestone.bind(null, m.id)} /></span>; } : undefined;
export const ProjectBadge = ({ s }: { s: Project["status"] }) => <Badge tone={s === "active" ? "blue" : s === "completed" ? "green" : "grey"}>{PROJECT_STATUS[s]}</Badge>;

/** The projects page for both sides: one shared track, then each project's stages. */
export async function TimelineView({ scope, sp, path, link }: { scope: Scope; sp: Search; path: string; link?: (p: Project) => string }) {
  const show = one(sp.show) === "completed" ? "completed" : "current"; const today = dayIn(scope.agency.timezone);
  const [all, st] = await Promise.all([trackItems(scope.clientId, true), stats(scope.clientId)]); const list = all.filter((i) => (i.project.status === "completed") === (show === "completed"));
  const tab = (id: string) => `${path}?${new URLSearchParams({ ...(one(sp.tab) ? { tab: one(sp.tab) } : {}), ...(id === "completed" ? { show: id } : {}) })}`;
  return (
    <>
      <Tabs label="Projects" active={show} items={[{ id: "current", label: "Current", href: tab("current"), count: all.filter((i) => i.project.status !== "completed").length }, { id: "completed", label: "Completed", href: tab("completed"), count: all.filter((i) => i.project.status === "completed").length }]} />
      {!list.length ? <div className="card"><Empty title={show === "current" ? "No current projects" : "No completed projects yet"} action={scope.can.manage && show === "current" ? <ProjectForm clientId={scope.clientId} tz={scope.agency.timezone} /> : undefined}>{show === "current" ? "Each project shows its stages, dates and progress here." : "Finished projects stay here for reference."}</Empty></div> : <>
        <section className="mb-5 rounded-3xl bg-navy p-5 sm:p-7"><Track items={list} today={today} link={link ?? ((p) => `#p-${p.id}`)} /></section>
        <div className="grid items-start gap-5 xl:grid-cols-2">{list.map(({ project: p, progress, milestones: ms, client }) => { const s = st.find((x) => x.project_id === p.id); return (
          <section key={p.id} id={`p-${p.id}`} className="card scroll-mt-24 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3"><div><h2 className="text-xl">{link ? <Link href={link(p)} className="hover:underline">{p.name}</Link> : p.name}</h2><p className="text-sm text-muted">{client ? `${client}. ` : ""}{fmtDate(p.start_date)} to {fmtDate(p.due_date)}</p></div><ProjectBadge s={p.status} /></div>
            {p.description && <p className="mt-3 max-w-[65ch] text-[#33375a]">{p.description}</p>}
            <div className="my-5"><Progress value={progress} done={s?.completed ?? 0} total={s?.total ?? 0} label={`${p.name} progress`} /></div>
            {ms.length ? <Steps milestones={ms} today={today} actions={milestoneActions(scope, today)} /> : <p className="text-muted">No milestones yet.</p>}
            {scope.can.manage && <div className="mt-4"><MilestoneForm projectId={p.id} /></div>}
          </section>); })}</div></>}
    </>
  );
}
export { Card };

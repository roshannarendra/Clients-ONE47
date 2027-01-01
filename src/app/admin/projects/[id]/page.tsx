import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { clients, milestones, people, projects, stats } from "@/lib/data";
import { dayIn, fmtDate } from "@/lib/format";
import { staffScope, type Search } from "@/lib/session";
import { deleteProject } from "@/actions/work";
import { Card, PageHead } from "@/components/bits";
import { Delete, FileForm, MilestoneForm, ProjectForm, TaskForm } from "@/components/forms";
import { Progress, Steps, Track } from "@/components/track";
import { TasksView } from "@/views/tasks";
import { milestoneActions, ProjectBadge } from "@/views/timeline";
export const metadata: Metadata = { title: "Project" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const { id } = await params, scope = await staffScope(), tz = scope.agency.timezone, today = dayIn(tz);
  const p = (await projects()).find((x) => x.id === id); if (!p) notFound();
  const [cs, who, ms, st] = await Promise.all([clients(), people(), milestones(p.client_id), stats(p.client_id)]); const c = cs.find((x) => x.id === p.client_id)!, mine = ms.filter((m) => m.project_id === id), s = st.find((x) => x.project_id === id);
  return (
    <><p className="mb-2"><Link className="link" href={`/admin/clients/${c.id}`}>{c.company}</Link></p>
      <PageHead title={p.name} sub={p.description ?? undefined}><ProjectForm project={p} tz={tz} /><FileForm quiet clientId={p.client_id} projectId={p.id} /><TaskForm clientId={p.client_id} projectId={p.id} tz={tz} /></PageHead>
      <section className="mb-5 rounded-3xl bg-navy p-5 sm:p-7"><Track items={[{ project: p, progress: s?.progress ?? 0, milestones: mine }]} today={today} link={() => "#milestones"} /></section>
      <div className="grid items-start gap-5 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0"><TasksView scope={{ ...scope, clientId: p.client_id }} sp={await searchParams} path={`/admin/projects/${id}`} projectId={id} /></div>
        <div className="grid gap-5"><Card title="Milestones" action={<MilestoneForm projectId={id} />}><div id="milestones">{mine.length ? <Steps milestones={mine} today={today} actions={milestoneActions(scope, today)} /> : <p className="text-muted">Add the main stages so the client can follow along.</p>}</div></Card>
          <Card title="Details"><Progress value={s?.progress ?? 0} done={s?.completed ?? 0} total={s?.total ?? 0} label="Project progress" /><dl className="my-5 grid gap-3">{([["Status", <ProjectBadge key="s" s={p.status} />], ["Category", p.category ?? "None"], ["Start date", fmtDate(p.start_date)], ["Expected completion", fmtDate(p.due_date)], ["Project manager", (p.manager_id && who.get(p.manager_id)?.full_name) || "No one yet"]] as [string, React.ReactNode][]).map(([k, v]) => <div key={k} className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl><Delete text what="project" name={p.name} run={deleteProject.bind(null, id)} body="Its tasks, comments and milestones are permanently deleted. Shared files are kept." /></Card></div>
      </div></>);
}

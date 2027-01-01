import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { db } from "@/lib/supabase";
import { only, people, projects, rows, stats, sum, waiting } from "@/lib/data";
import { dayIn, fmtDate, fmtTime } from "@/lib/format";
import { portalScope } from "@/lib/session";
import type { Task } from "@/lib/types";
import { Avatar, Badge, Bar, Card, StatusBadge } from "@/components/bits";
import { Track } from "@/components/track";
import { ActivityFeed } from "@/views/messages";
import { trackItems } from "@/views/timeline";
import { Due } from "@/views/tasks";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const scope = await portalScope((await params).slug); const c = scope.client!, tz = scope.agency.timezone, today = dayIn(tz), s = await db();
  const t = () => only(s.from("task_rows").select("*"), c.id);
  const [who, st, ps, items, ongoing, upcoming, done, due] = await Promise.all([people(), stats(c.id), projects(c.id), trackItems(c.id), t().eq("is_ongoing", true).order("due_date").limit(5).then((r) => rows<Task>(r)), t().eq("is_upcoming", true).order("due_date").limit(5).then((r) => rows<Task>(r)), t().eq("status", "completed").order("completed_at", { ascending: false }).limit(5).then((r) => rows<Task>(r)), waiting(c.id)]);
  const n = sum(st), m = c.manager_id ? who.get(c.manager_id) : null; const pn = new Map(ps.map((p) => [p.id, p.name])); const name = scope.preview ? c.contact_name : scope.me.full_name; const b = scope.base;
  const figures: [string, number, string][] = [["Total projects", n.projects, "timeline"], ["Active projects", n.active, "timeline"], ["Tasks completed", n.completed, "tasks?view=completed"], ["Tasks in progress", n.ongoing, "tasks?view=ongoing"], ["Upcoming tasks", n.upcoming, "tasks?view=upcoming"], ["Awaiting your approval", due, "approvals"]];
  const List = ({ list, none }: { list: Task[]; none: string }) => list.length ? <ul>{list.map((x) => <li key={x.id} className="border-t border-wash first:border-0"><Link href={`${b}/tasks?view=all&task=${x.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:underline"><span><span className="font-medium">{x.title}</span><span className="block text-sm text-muted">{pn.get(x.project_id)}</span></span><span className="flex items-center gap-3">{!x.overdue && x.status !== "completed" && <StatusBadge s={x.status} />}<Due t={x} /></span></Link></li>)}</ul> : <p className="text-muted">{none}</p>;
  const all = (to: string, l = "See all") => <Link className="link text-sm" href={`${b}/${to}`}>{l}</Link>;
  return (
    <div className="grid gap-5">
      <section className="overflow-hidden rounded-3xl bg-navy text-white">
        <div className="grid gap-6 p-5 sm:p-8 lg:grid-cols-[1fr_260px]">
          <div><p className="text-white/70">{fmtDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p><h1 className="mt-1 text-3xl sm:text-[40px] sm:leading-tight">Welcome back, {name.split(" ")[0]}</h1><p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-white/80">{m && <span className="inline-flex items-center gap-2"><span className="rounded-full ring-1 ring-white/30"><Avatar name={m.full_name} size={26} /></span>Your account manager is {m.full_name}</span>}<span>Last updated {fmtTime(c.last_activity_at, tz)}</span></p></div>
          <div className="self-end"><p className="mb-2 flex items-baseline justify-between"><span className="text-white/80">Overall progress</span><span className="font-display text-4xl font-semibold tabular-nums">{n.progress}%</span></p><Bar dark value={n.progress} label="Overall progress" /></div>
        </div>
        {items.length > 0 && <div className="border-t border-white/10 px-5 py-5 sm:px-8"><Track items={items} today={today} link={(p) => `${b}/timeline#p-${p.id}`} /></div>}
      </section>
      {due > 0 && <Link href={`${b}/approvals`} className="card flex items-center justify-between gap-4 !border-transparent !bg-lime px-5 py-4 text-navy sm:px-6"><span><b>{due} {due === 1 ? "item needs" : "items need"} your decision.</b> Work continues once you approve or ask for changes.</span><ArrowRight size={20} className="flex-none" /></Link>}
      <ul className="card grid grid-cols-2 overflow-hidden sm:grid-cols-3 xl:grid-cols-6">{figures.map(([k, v, to]) => <li key={k} className="-ml-px -mt-px border-l border-t border-wash"><Link href={`${b}/${to}`} className="block h-full p-5 hover:bg-paper"><span className="block font-display text-3xl font-semibold tabular-nums">{v}</span><span className="text-sm text-muted">{k}</span></Link></li>)}</ul>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Ongoing" action={all("tasks?view=ongoing")}><List list={ongoing} none="Nothing in progress right now." /></Card><Card title="Coming up" action={all("tasks?view=upcoming")}><List list={upcoming} none="Nothing scheduled yet." /></Card>
        <Card title="Recently completed" action={all("tasks?view=completed")}><List list={done} none="Finished work will show here." /></Card><Card title="Latest activity" action={all("messages")}><ActivityFeed scope={scope} limit={6} /></Card>
      </div>
      {n.overdue > 0 && <p className="text-sm text-muted"><Badge tone="red">{n.overdue} overdue</Badge> <Link className="link ml-2" href={`${b}/tasks?view=delayed`}>See delayed tasks</Link></p>}
    </div>
  );
}

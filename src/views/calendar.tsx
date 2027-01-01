import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/lib/supabase";
import { clients, only, projects, rows } from "@/lib/data";
import { addDays, clock, dayIn, fmtDate } from "@/lib/format";
import { one, type Scope, type Search } from "@/lib/session";
import { EVENT_KIND, type Milestone, type Task } from "@/lib/types";
import { deleteEvent } from "@/actions/work";
import { Empty, href } from "@/components/bits";
import { Delete, EventForm, type EventRow } from "@/components/forms";

type Item = { id: string; day: string; time?: string; title: string; type: string; cls: string; link?: string; ext?: string; sub: string; event?: EventRow };
const C = { task: "bg-[#e4e7ff] text-[#2b3bd0]", milestone: "bg-navy text-white", delivery: "bg-[#dcf5e8] text-good", launch: "bg-lime text-navy", meeting: "bg-[#dcf0ff] text-[#0b5e99]", late: "bg-[#fde3e7] text-bad" };
export async function CalendarView({ scope, sp, path }: { scope: Scope; sp: Search; path: string }) {
  const tz = scope.agency.timezone, today = dayIn(tz); const mode = (["week", "agenda"].includes(one(sp.cal)) ? one(sp.cal) : "month") as "month" | "week" | "agenda";
  const at = /^\d{4}-\d\d-\d\d$/.test(one(sp.day)) && !Number.isNaN(Date.parse(one(sp.day))) ? one(sp.day) : today; const mon = (d: string) => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
  const first = at.slice(0, 8) + "01", nextMonth = addDays(first, 32).slice(0, 8) + "01", last = addDays(nextMonth, -1);
  const a = mode === "month" ? mon(first) : mode === "week" ? mon(at) : at, b = mode === "month" ? addDays(mon(last), 6) : mode === "week" ? addDays(a, 6) : addDays(at, 29);
  const s = await db();
  const [ts, ms, es, ps, cs] = await Promise.all([only(s.from("task_rows").select("*").gte("due_date", a).lte("due_date", b), scope.clientId).then((r) => rows<Task>(r)), only(s.from("milestones").select("*").gte("due_date", a).lte("due_date", b), scope.clientId).then((r) => rows<Milestone>(r)), only(s.from("events").select("*").gte("starts_at", addDays(a, -1)).lte("starts_at", addDays(b, 2)).order("starts_at"), scope.clientId).then((r) => rows<EventRow>(r)), projects(scope.clientId), scope.clientId ? [] : clients()]);
  const pn = new Map(ps.map((p) => [p.id, p.name])), cn = new Map(cs.map((c) => [c.id, c.company])); const sub = (c: string, p: string | null) => [cn.get(c), p && pn.get(p)].filter(Boolean).join(": ");
  const where = (p: string) => scope.kind === "admin" ? `/admin/projects/${p}` : `${scope.base}/timeline#p-${p}`;
  const items: Item[] = [
    ...es.map((e) => ({ id: e.id, day: dayIn(tz, e.starts_at), time: clock(e.starts_at, tz), title: e.title, type: EVENT_KIND[e.kind], cls: e.kind === "launch" ? C.launch : e.kind === "delivery" ? C.delivery : e.kind === "deadline" ? C.late : C.meeting, ext: e.link ?? undefined, sub: [sub(e.client_id, e.project_id), e.notes].filter(Boolean).join(". "), event: e })),
    ...ms.map((m) => ({ id: m.id, day: m.due_date, title: m.title, type: "Milestone", cls: C.milestone, link: where(m.project_id), sub: sub(m.client_id, m.project_id) })),
    ...ps.filter((p) => p.due_date >= a && p.due_date <= b).map((p) => ({ id: p.id, day: p.due_date, title: `${p.name} due`, type: "Delivery date", cls: C.delivery, link: where(p.id), sub: sub(p.client_id, null) })),
    ...ts.map((t) => ({ id: t.id, day: t.due_date!, title: t.title, type: t.overdue ? "Overdue task" : t.status === "completed" ? "Completed task" : "Task due", cls: t.overdue ? C.late : C.task, link: `${scope.base}/tasks?view=all&task=${t.id}`, sub: sub(t.client_id, t.project_id) })),
  ].filter((i) => i.day >= a && i.day <= b);
  const go = (c: Record<string, string | null>) => href(path, sp, c); const on = (d: string) => items.filter((i) => i.day === d);
  const [prev, next] = mode === "month" ? [addDays(first, -1).slice(0, 8) + "01", nextMonth] : mode === "week" ? [addDays(at, -7), addDays(at, 7)] : [addDays(at, -30), addDays(at, 30)];
  const title = mode === "month" ? fmtDate(at, { month: "long", year: "numeric" }) : `${fmtDate(a, { day: "numeric", month: "short" })} to ${fmtDate(b)}`;
  const Chip = ({ i }: { i: Item }) => { const body = <span className={`block truncate rounded-md px-1.5 py-0.5 text-[13px] font-medium ${i.cls}`}>{i.time ? `${i.time} ` : ""}{i.title}</span>; const t = `${i.type}: ${i.title}${i.sub ? `. ${i.sub}` : ""}`; return i.link ? <Link href={i.link} title={t}>{body}</Link> : <Link scroll={false} href={go({ cal: "agenda", day: i.day })} title={t}>{body}</Link>; };
  const days = Array.from({ length: Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1 }, (_, i) => addDays(a, i));
  const Agenda = ({ from }: { from: string[] }) => { const used = from.filter((d) => on(d).length); return used.length ? <ol>{used.map((d) => <li key={d} className="grid gap-3 border-t border-wash px-5 py-4 first:border-0 sm:grid-cols-[130px_1fr]"><p className={d === today ? "font-bold" : "text-muted"}>{d === today ? "Today" : fmtDate(d, { weekday: "short", day: "numeric", month: "short" })}</p><ul className="grid gap-3">{on(d).map((i) => <li key={i.type + i.id} className="flex items-start gap-3"><span aria-hidden className={`mt-1.5 size-3 flex-none rounded-[4px] ${i.cls}`} /><div className="min-w-0 flex-1">{i.link ? <Link href={i.link} className="font-medium hover:underline">{i.title}</Link> : <span className="font-medium">{i.title}</span>}<p className="text-sm text-muted">{i.type}{i.time ? ` at ${i.time}` : ""}{i.sub ? `. ${i.sub}` : ""}</p>{i.ext && <a className="link text-sm" href={i.ext} target="_blank" rel="noreferrer">Join or open link</a>}</div>{i.event && scope.can.manage && <span className="flex"><EventForm event={i.event} agency={scope.agency} /><Delete what="event" name={i.title} run={deleteEvent.bind(null, i.id)} /></span>}</li>)}</ul></li>)}</ol> : <Empty title="Nothing scheduled">There are no dates in this period.</Empty>; };
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-1"><Link scroll={false} className="icon-btn" aria-label="Earlier" href={go({ day: prev })}><ChevronLeft size={20} /></Link><Link scroll={false} className="icon-btn" aria-label="Later" href={go({ day: next })}><ChevronRight size={20} /></Link><h2 className="ml-1 text-xl">{title}</h2>{at !== today && <Link scroll={false} className="btn btn-sm ml-3" href={go({ day: null })}>Today</Link>}</div>
        <nav aria-label="Calendar view" className="flex rounded-full bg-wash p-1">{(["month", "week", "agenda"] as const).map((m) => <Link key={m} scroll={false} aria-current={m === mode ? "page" : undefined} href={go({ cal: m })} className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize ${m === mode ? "bg-white" : "text-muted"}`}>{m}</Link>)}</nav></div>
      <div className="card overflow-hidden">{mode === "agenda" ? <Agenda from={days} /> : <>
        <div className="hidden md:block"><div className="grid grid-cols-7">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="px-3 py-2 text-sm text-muted">{d}</div>)}</div>
          <div className="grid grid-cols-7">{days.map((d) => { const l = on(d), max = mode === "week" ? 20 : 3; return <div key={d} className={`min-w-0 border-t border-wash p-2 [&:not(:nth-child(7n))]:border-r ${mode === "week" ? "min-h-80" : "min-h-28"} ${mode === "month" && d.slice(0, 7) !== at.slice(0, 7) ? "bg-paper" : ""}`}><span className={`mb-1 inline-grid size-7 place-items-center rounded-full text-sm tabular-nums ${d === today ? "bg-navy font-bold text-lime" : d.slice(0, 7) !== at.slice(0, 7) && mode === "month" ? "text-[#8a90b3]" : ""}`}>{+d.slice(8)}</span><div className="grid grid-cols-[minmax(0,1fr)] gap-1">{l.slice(0, max).map((i) => <Chip key={i.type + i.id} i={i} />)}{l.length > max && <Link scroll={false} href={go({ cal: "agenda", day: d })} className="px-1.5 text-[13px] text-muted hover:underline">{l.length - max} more</Link>}</div></div>; })}</div></div>
        <div className="md:hidden"><Agenda from={mode === "month" ? days.filter((d) => d.slice(0, 7) === at.slice(0, 7)) : days} /></div></>}</div>
      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">{[["Tasks", C.task], ["Milestones", C.milestone], ["Deliveries", C.delivery], ["Launches", C.launch], ["Meetings", C.meeting], ["Overdue or deadline", C.late]].map(([l, c]) => <span key={l} className="inline-flex items-center gap-2"><i className={`size-3 rounded-[4px] ${c}`} />{l}</span>)}</p>
    </>
  );
}

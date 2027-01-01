import Link from "next/link";
import { dayDiff, fmtDay, fmtDate } from "@/lib/format";
import type { Milestone, Project } from "@/lib/types";
import { Bar } from "./bits";

/** Every project on one shared time axis, lined up against today. */
export function Track({ items, today, link }: { today: string; link: (p: Project) => string; items: { project: Project; progress: number; milestones: Milestone[]; client?: string }[] }) {
  if (!items.length) return null;
  const a = items.map((i) => i.project.start_date).sort()[0], b = items.map((i) => i.project.due_date).sort().at(-1)!;
  const from = a < today ? a : today, to = b > today ? b : today, span = Math.max(1, dayDiff(from, to));
  const x = (d: string) => Math.min(100, Math.max(0, (dayDiff(from, d) / span) * 100));
  const t = x(today);
  const months: { label: string; at: number }[] = []; const every = span > 400 ? 3 : span > 200 ? 2 : 1;
  for (let d = new Date(from.slice(0, 8) + "01T00:00:00Z"), i = 0; ; i++) { d.setUTCMonth(d.getUTCMonth() + 1); const s = d.toISOString().slice(0, 10); if (s > to) break; if (i % every === 0) months.push({ label: fmtDate(s, { month: "short" }), at: x(s) }); }
  return (
    <div className="on-navy text-white"><div className="relative">
      <div aria-hidden className="relative mb-2 h-5 text-[13px] text-white/60">{months.filter((m) => Math.abs(m.at - t) > 9 && m.at < 95).map((m) => <span key={m.at} className="absolute -translate-x-1/2" style={{ left: `${m.at}%` }}>{m.label}</span>)}
        <span className="absolute whitespace-nowrap font-bold text-lime" style={{ left: `${t}%`, transform: `translateX(${t < 8 ? 0 : t > 92 ? -100 : -50}%)` }}>Today</span></div>
      <div aria-hidden className="absolute bottom-0 top-6 w-0.5 -translate-x-1/2 bg-lime" style={{ left: `${t}%` }} />
      <ul>{items.map(({ project: p, progress, milestones: ms, client }) => {
        const l = x(p.start_date), r = x(p.due_date);
        return (
          <li key={p.id} className="border-t border-white/10 py-4 first:border-0">
            <div className="relative flex flex-wrap items-baseline justify-between gap-x-4"><Link href={link(p)} className="relative z-10 bg-navy pr-2 font-bold hover:underline">{p.name}{client && <span className="font-normal text-white/65"> for {client}</span>}</Link><span className="relative z-10 bg-navy text-sm sm:pl-2 tabular-nums text-white/75">{progress}% complete, due {fmtDay(p.due_date)}</span></div>
            <div className="relative mt-3 h-4">
              <div className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/20" style={{ left: `${l}%`, width: `${Math.max(1, r - l)}%` }}><div className="h-full rounded-full bg-sky" style={{ width: `${progress}%` }} /></div>
              {ms.map((m) => { const late = !m.completed_on && m.due_date < today; return <span key={m.id} title={`${m.title}, ${m.completed_on ? "completed" : late ? "delayed, was due" : "due"} ${fmtDay(m.completed_on ?? m.due_date)}`} className={`absolute top-1/2 z-10 size-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[3px] border-2 ${m.completed_on ? "border-lime bg-lime" : late ? "border-[#ff9d6b] bg-[#ff9d6b]" : "border-white bg-navy"}`} style={{ left: `${x(m.due_date)}%` }} />; })}
            </div>
          </li>);
      })}</ul></div>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-white/70"><Key c="border-lime bg-lime">Milestone done</Key><Key c="border-white">Coming up</Key><Key c="border-[#ff9d6b] bg-[#ff9d6b]">Delayed</Key></p>
    </div>
  );
}
const Key = ({ c, children }: { c: string; children: React.ReactNode }) => <span className="inline-flex items-center gap-2"><i className={`size-2.5 rotate-45 rounded-[2px] border-2 ${c}`} />{children}</span>;

export function Steps({ milestones, today, actions }: { milestones: Milestone[]; today: string; actions?: (m: Milestone) => React.ReactNode }) {
  const now = milestones.find((m) => !m.completed_on)?.id;
  return <ol>{milestones.map((m, i) => {
    const late = !m.completed_on && m.due_date < today;
    const state = m.completed_on ? "Completed" : late ? "Delayed" : m.id === now ? "Current stage" : "Upcoming";
    return <li key={m.id} className="relative flex items-start gap-4 pb-5 last:pb-0">{i < milestones.length - 1 && <span aria-hidden className={`absolute left-[7px] top-5 h-full w-0.5 ${m.completed_on ? "bg-navy" : "bg-line"}`} />}
      <span aria-hidden className={`relative mt-1 size-4 flex-none rounded-full border-2 ${m.completed_on ? "border-navy bg-navy" : late ? "border-warn bg-white" : m.id === now ? "border-navy bg-lime" : "border-[#b9bed6] bg-white"}`} />
      <div className="min-w-0 flex-1"><p className="font-medium">{m.title}</p><p className={`text-sm ${late ? "text-warn" : "text-muted"}`}>{state}, {m.completed_on ? fmtDay(m.completed_on) : `due ${fmtDay(m.due_date)}`}</p></div>{actions?.(m)}</li>;
  })}</ol>;
}
export const Progress = ({ value, done, total, label }: { value: number; done: number; total: number; label: string }) => <div><div className="mb-1.5 flex justify-between text-sm"><span className="text-muted">{total ? `${done} of ${total} tasks done` : "No tasks yet"}</span><span className="font-bold tabular-nums">{value}%</span></div><Bar value={value} label={label} /></div>;

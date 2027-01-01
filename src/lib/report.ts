import "server-only";
import { db } from "./supabase";
import { milestones, only, projects, rows, stats, sum } from "./data";
import { dayIn, fmtDate } from "./format";

export async function report(tz: string, clientId?: string) {
  const s = await db(); const today = dayIn(tz);
  const [st, ps, ms, month, files] = await Promise.all([stats(clientId), projects(clientId), milestones(clientId), only(s.from("monthly_completions").select("*"), clientId).then((r) => rows<{ month: string; completed: number }>(r)),
    (async () => { const c = (a: string) => only(s.from("files").select("id", { count: "exact", head: true }).eq("approval", a), clientId); const [x, y] = await Promise.all([c("approved"), only(s.from("files").select("id", { count: "exact", head: true }), clientId)]); return { approved: x.count ?? 0, shared: y.count ?? 0 }; })()]);
  const keys: string[] = []; for (let i = 5; i >= 0; i--) { const d = new Date(today.slice(0, 7) + "-01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - i); keys.push(d.toISOString().slice(0, 7)); }
  const done = ms.filter((m) => m.completed_on);
  return { today, total: sum(st), months: keys.map((k) => ({ label: fmtDate(k + "-01", { month: "short" }), completed: month.filter((m) => m.month === k).reduce((a, m) => a + m.completed, 0) })), files,
    milestones: { onTime: done.filter((m) => m.completed_on! <= m.due_date).length, late: done.filter((m) => m.completed_on! > m.due_date).length, delayed: ms.filter((m) => !m.completed_on && m.due_date < today).length, upcoming: ms.filter((m) => !m.completed_on && m.due_date >= today).length },
    projects: ps.map((p) => ({ ...p, stat: st.find((x) => x.project_id === p.id)! })) };
}

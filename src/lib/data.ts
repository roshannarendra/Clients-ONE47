import "server-only";
import { cache } from "react";
import { db } from "./supabase";
import type { Client, Milestone, Profile, Project, Stat } from "./types";

// Every read here uses the signed-in person's own permissions.
// Passing a clientId narrows it further; it never widens it.
export const only = <Q>(q: Q, clientId?: string): Q => (clientId ? ((q as { eq(c: string, v: string): unknown }).eq("client_id", clientId) as Q) : q);
function rows<T>(r: { data: unknown; error: { message: string } | null }): T[] { if (r.error) throw new Error(r.error.message); return (r.data ?? []) as T[]; }
export { rows };

export const people = cache(async () => new Map(rows<Profile>(await (await db()).from("profiles").select("*").order("full_name")).map((p) => [p.id, p])));
export const clients = cache(async () => rows<Client>(await (await db()).from("clients").select("*").order("company")));
export const projects = cache(async (clientId?: string) => rows<Project>(await only((await db()).from("projects").select("*").order("due_date"), clientId)));
export const milestones = cache(async (clientId?: string) => rows<Milestone>(await only((await db()).from("milestones").select("*").order("position").order("due_date"), clientId)));
export const stats = cache(async (clientId?: string) => rows<Stat>(await only((await db()).from("project_stats").select("*"), clientId)));
export const sum = (s: Stat[]) => {
  const t = s.reduce((a, x) => ({ total: a.total + x.total, completed: a.completed + x.completed, ongoing: a.ongoing + x.ongoing, upcoming: a.upcoming + x.upcoming, awaiting: a.awaiting + x.awaiting, overdue: a.overdue + x.overdue }), { total: 0, completed: 0, ongoing: 0, upcoming: 0, awaiting: 0, overdue: 0 });
  return { ...t, projects: s.length, active: s.filter((x) => x.status === "active").length, progress: t.total ? Math.round((t.completed / t.total) * 100) : 0 };
};
/** Decisions a client still has to make. A file attached to a task that is itself waiting counts once, with the task. */
export const waiting = cache(async (clientId?: string) => {
  const s = await db();
  const [t, f] = await Promise.all([only(s.from("tasks").select("id").eq("status", "awaiting_approval"), clientId), only(s.from("files").select("id, task_id").eq("approval", "pending"), clientId)]);
  const tasks = new Set(rows<{ id: string }>(t).map((x) => x.id));
  return tasks.size + rows<{ id: string; task_id: string | null }>(f).filter((x) => !x.task_id || !tasks.has(x.task_id)).length;
});
export const team = async () => [...(await people()).values()].filter((p) => p.role !== "client" && p.active);
export const opts = (l: { id: string; name?: string; company?: string; full_name?: string }[]) => l.map((x) => ({ value: x.id, label: x.name ?? x.company ?? x.full_name ?? "" }));
export const PAGE = 40;

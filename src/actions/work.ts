"use server";
import { z } from "zod";
import { db } from "@/lib/supabase";
import { check, f, run, Stop } from "@/lib/action";
import { sendMail } from "@/lib/mail";
import { session, staffScope } from "@/lib/session";
import { slugify, zonedToIso } from "@/lib/format";

const site = () => process.env.NEXT_PUBLIC_SITE_URL!.replace(/\/$/, "");
/** Emails a client's active logins. Skipped in the demo workspace and when email is not set up. */
async function mailClient(clientId: string, subject: string, lines: string[], path: string, kind: string) {
  const { agency } = await staffScope();
  if (agency.is_demo) return false;
  const s = await db();
  const [{ data: c }, { data: p }] = await Promise.all([s.from("clients").select("slug, portal_active").eq("id", clientId).single(), s.from("profiles").select("email, muted").eq("client_id", clientId).eq("active", true).not("user_id", "is", null)]);
  if (!c?.portal_active) return false;
  return sendMail((p ?? []).filter((x) => !x.muted.includes(kind)).map((x) => x.email), subject, lines, { label: "Open your portal", url: `${site()}/portal/${c.slug}/${path}` });
}
async function clientOf(table: "projects" | "tasks" | "updates" | "files", id: string) {
  const { data } = await (await db()).from(table).select("client_id").eq("id", id).maybeSingle();
  if (!data) throw new Stop("That item no longer exists.");
  return data.client_id as string;
}

// Clients
export async function saveClient(form: FormData) {
  return run(z.object({ id: f.optId, company: f.text("the company name", 120), contact_name: f.text("a contact person", 120), contact_email: f.email, manager_id: f.optId, slug: f.opt(60), logo_path: f.opt(300) }), form, async ({ id, slug, ...v }) => {
    const s = await db(); const { agency } = await staffScope();
    const clean = slugify(slug || v.company);
    if (!clean) throw new Stop("Use letters or numbers in the portal address.");
    if (id) { check(await s.from("clients").update({ ...v, slug: clean }).eq("id", id).select("id")); return { message: "Client saved" }; }
    let r = await s.from("clients").insert({ ...v, slug: clean, agency_id: agency.id }).select("id").single();
    if (r.error?.code === "23505") r = await s.from("clients").insert({ ...v, slug: `${clean}-${Math.random().toString(36).slice(2, 6)}`, agency_id: agency.id }).select("id").single();
    check(r);
    check(await s.from("profiles").insert({ agency_id: agency.id, client_id: r.data!.id, role: "client", full_name: v.contact_name, email: v.contact_email }));
    return { message: "Client created", go: `/admin/clients/${r.data!.id}?tab=access` };
  });
}
export async function saveAccess(form: FormData) {
  return run(z.object({ id: f.id, portal_active: f.flag, can_approve: f.flag, can_comment: f.flag, can_download: f.flag, can_see_reports: f.flag }), { portal_active: "", can_approve: "", can_comment: "", can_download: "", can_see_reports: "", ...Object.fromEntries(form) }, async ({ id, ...v }) => {
    check(await (await db()).from("clients").update(v).eq("id", id).select("id"), "Only an owner can change access."); return { message: "Access saved" };
  });
}
export async function deleteClient(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => {
    const s = await db();
    const { data: files } = await s.from("files").select("storage_path").eq("client_id", id).not("storage_path", "is", null);
    check(await s.from("clients").delete().eq("id", id).select("id"), "Only an owner can delete a client.");
    const paths = (files ?? []).map((x) => x.storage_path as string);
    if (paths.length) await import("@/lib/supabase").then(async ({ serviceDb }) => { for (let i = 0; i < paths.length; i += 100) await serviceDb().storage.from("client-files").remove(paths.slice(i, i + 100)); });
    return { message: "Client deleted", go: "/admin/clients" };
  });
}
export async function notifyClient(form: FormData) {
  return run(z.object({ client_id: f.id, title: f.text("a title"), body: f.opt(1000) }), form, async (v) => {
    check(await (await db()).rpc("notify_client", { p_client: v.client_id, p_title: v.title, p_body: v.body ?? "" }));
    const sent = await mailClient(v.client_id, v.title, [v.title, v.body ?? ""].filter(Boolean), "", "announcement");
    return { message: sent ? "Notification sent, and emailed" : "Notification sent to their portal" };
  });
}

// People
export async function saveMember(form: FormData) {
  return run(z.object({ id: f.optId, client_id: f.optId, full_name: f.text("a name", 120), email: z.preprocess((v) => v || undefined, f.email.optional()), title: f.opt(80), role: z.enum(["super_admin", "team", "client"]) }), form, async (v) => {
    const s = await db(); const { agency } = await staffScope();
    if (v.id) { check(await s.rpc("set_member", { p_id: v.id, p_name: v.full_name, p_title: v.title, p_role: v.role, p_active: true })); return { message: "Saved" }; }
    if (!v.email) throw new Stop("Enter an email address.");
    check(await s.from("profiles").insert({ agency_id: agency.id, client_id: v.client_id, role: v.client_id ? "client" : v.role, full_name: v.full_name, email: v.email, title: v.title }));
    return { message: `${v.full_name} added. Create a link so they can sign in.` };
  });
}
export async function setMemberActive(id: string, active: boolean) {
  return run(z.object({ id: f.id }), { id }, async () => {
    const s = await db();
    const { data: p } = await s.from("profiles").select("*").eq("id", id).single();
    if (!p) throw new Stop("That person no longer exists.");
    check(await s.rpc("set_member", { p_id: id, p_name: p.full_name, p_title: p.title, p_role: p.role, p_active: active }));
    return { message: active ? "Access restored" : "Access revoked. They are locked out now." };
  });
}
export async function deleteMember(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("profiles").delete().eq("id", id).select("id"), "Only an owner can remove people."); return { message: "Person removed" }; });
}

// Projects and milestones
export async function saveProject(form: FormData) {
  return run(z.object({ id: f.optId, client_id: f.id, name: f.text("a project name", 160), description: f.opt(), category: f.opt(80), status: z.enum(["planning", "active", "on_hold", "completed"]), start_date: f.date, due_date: f.date, manager_id: f.optId, milestones: f.opt(2000) })
    .refine((v) => v.due_date >= v.start_date, { path: ["due_date"], message: "This must be on or after the start date." }), form, async ({ id, client_id, milestones, ...v }) => {
    const s = await db();
    if (id) { check(await s.from("projects").update(v).eq("id", id).select("id")); return { message: "Project saved" }; }
    const r = await s.from("projects").insert({ ...v, client_id }).select("id").single(); check(r);
    const names = (milestones ?? "").split("\n").map((x) => x.trim().slice(0, 160)).filter(Boolean);
    if (names.length) {
      const a = Date.parse(v.start_date), span = Date.parse(v.due_date) - a;
      check(await s.from("milestones").insert(names.map((title, i) => ({ client_id, project_id: r.data!.id, title, position: i + 1, due_date: new Date(a + (span * (i + 1)) / names.length).toISOString().slice(0, 10) }))));
    }
    return { message: "Project created", go: `/admin/projects/${r.data!.id}` };
  });
}
export async function deleteProject(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("projects").delete().eq("id", id).select("id")); return { message: "Project deleted", go: "/admin/projects" }; });
}
export async function saveMilestone(form: FormData) {
  return run(z.object({ id: f.optId, project_id: f.id, title: f.text("a title", 160), due_date: f.date }), form, async ({ id, project_id, ...v }) => {
    const s = await db();
    if (id) { check(await s.from("milestones").update(v).eq("id", id).select("id")); return { message: "Milestone saved" }; }
    const { count } = await s.from("milestones").select("id", { count: "exact", head: true }).eq("project_id", project_id);
    check(await s.from("milestones").insert({ ...v, project_id, client_id: await clientOf("projects", project_id), position: (count ?? 0) + 1 })); return { message: "Milestone added" };
  });
}
export async function toggleMilestone(id: string, done: string | null) {
  return run(z.object({ id: f.id, done: f.optDate }), { id, done }, async (v) => { check(await (await db()).from("milestones").update({ completed_on: v.done }).eq("id", id).select("id")); return { message: v.done ? "Milestone completed" : "Milestone reopened" }; });
}
export async function deleteMilestone(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("milestones").delete().eq("id", id).select("id")); return { message: "Milestone deleted" }; });
}

// Tasks
const status = z.enum(["not_started", "upcoming", "in_progress", "under_review", "awaiting_approval", "revision_required", "completed", "on_hold"]);
export async function saveTask(form: FormData) {
  return run(z.object({ id: f.optId, project_id: f.id, title: f.text("a title"), description: f.opt(), category: f.opt(80), priority: z.enum(["low", "medium", "high", "urgent"]), status, start_date: f.optDate, due_date: f.optDate, assignee_id: f.optId })
    .refine((v) => !v.start_date || !v.due_date || v.due_date >= v.start_date, { path: ["due_date"], message: "This must be on or after the start date." }), form, async ({ id, ...v }) => {
    const s = await db(); const client_id = await clientOf("projects", v.project_id);
    let was: string | undefined;
    if (id) {
      const { data: old } = await s.from("tasks").select("client_id, status").eq("id", id).maybeSingle();
      if (old && old.client_id !== client_id) throw new Stop("A task can only move between projects of the same client.");
      was = old?.status;
      check(await s.from("tasks").update(v).eq("id", id).select("id"));
    } else check(await s.from("tasks").insert({ ...v, client_id }));
    if (v.status === "awaiting_approval" && was !== v.status) await mailClient(client_id, "Your approval is needed", [`"${v.title}" is ready for you to review.`], "approvals", "approval_request");
    return { message: id ? "Task saved" : "Task added" };
  });
}
export async function setTaskStatus(id: string, next: string) {
  return run(z.object({ id: f.id, next: status }), { id, next }, async (v) => {
    const r = await (await db()).from("tasks").update({ status: v.next }).eq("id", id).select("client_id, title"); check(r);
    if (v.next === "awaiting_approval") await mailClient(r.data![0].client_id, "Your approval is needed", [`"${r.data![0].title}" is ready for you to review.`], "approvals", "approval_request");
    return { message: "Status updated" };
  });
}
export async function deleteTask(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("tasks").delete().eq("id", id).select("id")); return { message: "Task deleted" }; });
}

// Updates
export async function saveUpdate(form: FormData) {
  return run(z.object({ id: f.optId, client_id: f.id, project_id: f.optId, kind: z.enum(["completed", "current", "development", "blocker", "upcoming", "announcement"]), title: f.text("a title"), body: f.text("the update", 5000), link: f.url }), form, async ({ id, link, ...v }) => {
    const s = await db();
    if (id) { check(await s.from("updates").update(v).eq("id", id).select("id")); return { message: "Update saved" }; }
    const r = await s.from("updates").insert(v).select("id").single(); check(r);
    if (link) check(await s.from("files").insert({ client_id: v.client_id, project_id: v.project_id, update_id: r.data!.id, name: `Link: ${v.title}`.slice(0, 255), external_url: link, category: "Website links" }));
    await mailClient(v.client_id, v.title, [v.title, v.body], "updates", "new_update");
    return { message: "Update published" };
  });
}
export async function deleteUpdate(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("updates").delete().eq("id", id).select("id")); return { message: "Update deleted" }; });
}
export async function acknowledgeUpdate(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => {
    const x = await session(); if (!x?.me?.client_id) throw new Stop("Only the client can confirm an update.");
    const r = await (await db()).from("update_reads").insert({ update_id: id, client_id: x.me.client_id, profile_id: x.me.id });
    if (r.error?.code !== "23505") check(r);
    return { message: "Marked as read" };
  });
}

// Files. The upload itself goes straight from the browser to private storage.
export async function addFile(v: { client_id: string; project_id?: string | null; task_id?: string | null; update_id?: string | null; name: string; description?: string; category: string; mime?: string; size?: number; storage_path?: string; external_url?: string; needs_approval?: boolean }) {
  return run(z.object({ client_id: f.id, project_id: f.optId, task_id: f.optId, update_id: f.optId, name: f.text("a file name", 255), description: f.opt(1000), category: f.text("a category", 60), mime: f.opt(150), size: z.number().int().nonnegative().nullish(), storage_path: f.opt(600), external_url: f.url, needs_approval: f.flag }), v, async ({ needs_approval, ...x }) => {
    const s = await db();
    if (x.task_id && !x.project_id) { const { data } = await s.from("tasks").select("project_id").eq("id", x.task_id).single(); x.project_id = data?.project_id ?? null; }
    check(await s.from("files").insert({ ...x, approval: needs_approval ? "pending" : "not_needed" }));
    if (needs_approval) await mailClient(x.client_id, "Your approval is needed", [`"${x.name}" is ready for you to review.`], "approvals", "approval_request");
    return { message: "File shared" };
  });
}
export async function deleteFile(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => {
    const s = await db(); const r = await s.from("files").delete().eq("id", id).select("storage_path"); check(r);
    const p = r.data![0].storage_path; if (p) await s.storage.from("client-files").remove([p]);
    return { message: "File deleted" };
  });
}
export async function requestFileApproval(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("files").update({ approval: "pending" }).eq("id", id).select("id")); return { message: "Approval requested" }; });
}

// Conversation, notes, reviews
export async function addComment(form: FormData) {
  return run(z.object({ client_id: f.id, task_id: f.optId, update_id: f.optId, file_id: f.optId, body: f.text("a message", 5000) }), form, async (v) => { check(await (await db()).from("comments").insert(v)); return { message: "Sent" }; });
}
export async function deleteComment(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("comments").delete().eq("id", id).select("id")); return { message: "Comment deleted" }; });
}
export async function addNote(form: FormData) {
  return run(z.object({ client_id: f.id, task_id: f.optId, body: f.text("a note", 5000) }), form, async (v) => { check(await (await db()).from("internal_notes").insert(v)); return { message: "Note saved for the team" }; });
}
export async function deleteNote(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("internal_notes").delete().eq("id", id).select("id")); return { message: "Note deleted" }; });
}
export async function submitReview(form: FormData) {
  return run(z.object({ task_id: f.optId, file_id: f.optId, decision: z.enum(["approved", "revision", "feedback"]), note: f.opt(5000) }).refine((v) => v.decision === "approved" || v.note, { path: ["note"], message: "Add a note so the team knows what to do." }), form, async (v) => {
    check(await (await db()).rpc("submit_review", { p_task: v.task_id, p_file: v.file_id, p_decision: v.decision, p_note: v.note }));
    return { message: v.decision === "approved" ? "Approved" : v.decision === "revision" ? "Revision requested" : "Feedback sent" };
  });
}

// Calendar
export async function saveEvent(form: FormData) {
  return run(z.object({ id: f.optId, client_id: f.id, project_id: f.optId, title: f.text("a title"), kind: z.enum(["meeting", "launch", "delivery", "deadline", "activity"]), date: f.date, time: z.string().regex(/^\d\d:\d\d$/, "Choose a time."), link: f.url, notes: f.opt(1000) }), form, async ({ id, date, time, ...v }) => {
    const { agency } = await staffScope(); const row = { ...v, starts_at: zonedToIso(`${date}T${time}`, agency.timezone) }; const s = await db();
    if (id) check(await s.from("events").update(row).eq("id", id).select("id")); else check(await s.from("events").insert(row));
    return { message: id ? "Event saved" : "Event added" };
  });
}
export async function deleteEvent(id: string) {
  return run(z.object({ id: f.id }), { id }, async () => { check(await (await db()).from("events").delete().eq("id", id).select("id")); return { message: "Event deleted" }; });
}

// Notifications and account
export async function markRead(id: string | null) {
  return run(z.object({ id: f.optId }), { id }, async () => {
    const q = (await db()).from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    check({ error: (await (id ? q.eq("id", id) : q)).error });
  });
}
export async function clearNotifications() {
  return run(z.object({}), {}, async () => { check({ error: (await (await db()).from("notifications").delete().not("read_at", "is", null)).error }); return { message: "Read notifications cleared" }; });
}
export async function saveAccount(form: FormData) {
  return run(z.object({ full_name: f.text("your name", 120), title: f.opt(80) }), form, async (v) => {
    const x = await session(); if (!x?.me) throw new Stop("Sign in again.");
    check(await (await db()).from("profiles").update(v).eq("id", x.me.id).select("id")); return { message: "Profile saved" };
  });
}
export async function saveMuted(form: FormData) {
  return run(z.object({}), {}, async () => {
    const x = await session(); if (!x?.me) throw new Stop("Sign in again.");
    const on = form.getAll("on").map(String), all = form.getAll("all").map(String);
    check(await (await db()).from("profiles").update({ muted: all.filter((k) => !on.includes(k)) }).eq("id", x.me.id).select("id")); return { message: "Notification choices saved" };
  });
}

// Agency and workspaces
export async function saveAgency(form: FormData) {
  return run(z.object({ name: f.text("your agency name", 120), website: f.url, email: z.preprocess((v) => v || null, f.email.nullable()), timezone: z.string().refine((t) => { try { new Intl.DateTimeFormat("en", { timeZone: t }); return true; } catch { return false; } }, "Choose a time zone."), logo_path: f.opt(300) }), form, async (v) => {
    const { agency } = await staffScope(); check(await (await db()).from("agencies").update(v).eq("id", agency.id).select("id"), "Only an owner can change agency settings."); return { message: "Agency saved" };
  });
}
export async function switchWorkspace(profileId: string) {
  return run(z.object({ id: f.id }), { id: profileId }, async () => { check(await (await db()).rpc("switch_workspace", { p_profile: profileId })); return { go: "/admin" }; });
}
export async function openDemo() {
  return run(z.object({}), {}, async () => { const s = await db(); const r = await s.rpc("create_demo_workspace"); check(r); check(await s.rpc("switch_workspace", { p_profile: r.data })); return { go: "/admin", message: "You are in the demo workspace" }; });
}
export async function deleteDemo() {
  return run(z.object({}), {}, async () => { check(await (await db()).rpc("delete_demo_workspace")); return { go: "/admin", message: "Demo workspace deleted" }; });
}

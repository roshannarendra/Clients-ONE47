// Proves one client can never reach another client's data, by calling the database
// directly with a real client login, skipping the website completely.
// Run against a LOCAL Supabase only: npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
try { process.loadEnvFile(".env.local"); } catch {}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, pub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!/127\.0\.0\.1|localhost/.test(url ?? "")) throw new Error("These tests create and delete data. Point .env.local at a local Supabase first.");
const o = { auth: { persistSession: false } }, root = createClient(url, process.env.SUPABASE_SECRET_KEY, o), pass = "isolation-test-pass", tag = Date.now();
const must = (r) => { assert.ifError(r.error); return r.data; };
const ids = {}, users = [];
const TABLES = ["projects", "milestones", "tasks", "updates", "files", "events", "comments", "reviews", "activity", "task_rows", "project_stats"];
async function login(name, row) {
  const email = `${name}-${tag}@example.com`; const u = must(await root.auth.admin.createUser({ email, password: pass, email_confirm: true })).user; users.push(u.id);
  ids[name] = must(await root.from("profiles").insert({ user_id: u.id, full_name: name, email, ...row }).select("id").single()).id;
  const c = createClient(url, pub, o); must(await c.auth.signInWithPassword({ email, password: pass })); return c;
}
let owner, team, a, b, rival;
async function fill(k, agency) {
  const c = must(await root.from("clients").insert({ agency_id: agency, slug: `t-${k}-${tag}`, company: k, contact_name: k, contact_email: "x@example.com" }).select("id").single()).id;
  const p = must(await root.from("projects").insert({ client_id: c, name: "P", start_date: "2026-01-01", due_date: "2026-02-01" }).select("id").single()).id;
  const t = must(await root.from("tasks").insert({ client_id: c, project_id: p, title: `secret ${k}`, status: "awaiting_approval" }).select("id").single()).id;
  must(await root.from("milestones").insert({ client_id: c, project_id: p, title: "M", due_date: "2026-01-20" }));
  const u = must(await root.from("updates").insert({ client_id: c, title: "U", body: "B" }).select("id").single()).id;
  const path = `${c}/x/a.txt`; must(await root.storage.from("client-files").upload(path, new Blob(["private"]), { upsert: true }));
  const f = must(await root.from("files").insert({ client_id: c, name: "a.txt", storage_path: path, approval: "pending" }).select("id").single()).id;
  must(await root.from("events").insert({ client_id: c, title: "E", starts_at: new Date().toISOString() })); must(await root.from("comments").insert({ client_id: c, body: "hello" }));
  must(await root.from("internal_notes").insert({ client_id: c, body: "team only" })); must(await root.from("reviews").insert({ client_id: c, subject: "S", decision: "approved" }));
  return { c, p, t, u, f, path };
}
before(async () => {
  const ag = must(await root.from("agencies").insert([{ name: "Test one", is_demo: true }, { name: "Test two", is_demo: true }]).select("id")); [ids.ag1, ids.ag2] = ag.map((x) => x.id);
  ids.A = await fill("a", ids.ag1); ids.B = await fill("b", ids.ag1); ids.R = await fill("r", ids.ag2);
  owner = await login("owner", { agency_id: ids.ag1, role: "super_admin" }); team = await login("team", { agency_id: ids.ag1, role: "team" }); rival = await login("rival", { agency_id: ids.ag2, role: "super_admin" });
  a = await login("usera", { agency_id: ids.ag1, role: "client", client_id: ids.A.c }); b = await login("userb", { agency_id: ids.ag1, role: "client", client_id: ids.B.c });
});
after(async () => { await root.storage.from("client-files").remove([ids.A, ids.B, ids.R].map((x) => x.path)); await root.from("agencies").delete().in("id", [ids.ag1, ids.ag2]); for (const u of users) await root.auth.admin.deleteUser(u); });

test("a client sees only their own rows in every table", async () => {
  for (const t of TABLES) { const r = must(await a.from(t).select("client_id")); assert.ok(r.length > 0, `${t} is empty`); assert.ok(r.every((x) => x.client_id === ids.A.c), `${t} leaked`); assert.equal(must(await a.from(t).select("client_id").eq("client_id", ids.B.c)).length, 0, t); }
  assert.deepEqual(must(await a.from("clients").select("id")).map((x) => x.id), [ids.A.c]);
});
test("a client cannot see other clients' people, or any invite", async () => {
  const p = must(await a.from("profiles").select("id, client_id")); assert.ok(p.every((x) => x.client_id === null || x.client_id === ids.A.c)); assert.equal(must(await a.from("invites").select("id")).length, 0);
  assert.ok((await owner.from("invites").select("token_hash")).error, "token fingerprints must not be readable");
});
test("internal notes are invisible to clients and visible to the team", async () => { assert.equal(must(await a.from("internal_notes").select("id")).length, 0); assert.equal(must(await team.from("internal_notes").select("id")).length, 2); assert.ok((await a.from("internal_notes").insert({ client_id: ids.A.c, body: "x" })).error); });
test("a client cannot change work, their permissions, or their role", async () => {
  for (const [t, v, id] of [["tasks", { status: "completed" }, ids.A.t], ["files", { approval: "approved" }, ids.A.f], ["projects", { name: "x" }, ids.A.p], ["clients", { can_download: true }, ids.A.c]]) assert.equal((await a.from(t).update(v).eq("id", id).select("id")).data?.length ?? 0, 0, t);
  assert.ok((await a.from("profiles").update({ role: "super_admin" }).eq("id", ids.usera)).error); assert.ok((await a.from("profiles").update({ client_id: ids.B.c }).eq("id", ids.usera)).error);
  assert.ok((await a.from("tasks").insert({ client_id: ids.A.c, project_id: ids.A.p, title: "x" })).error); assert.ok((await a.rpc("set_member", { p_id: ids.usera, p_name: "x", p_title: null, p_role: "super_admin", p_active: true })).error);
  assert.ok((await a.rpc("bootstrap_agency", { p_user: users[0], p_email: "x", p_name: "x", p_agency: "x", p_timezone: "UTC" })).error); assert.ok((await a.rpc("create_demo_workspace")).error); assert.ok((await a.rpc("switch_workspace", { p_profile: ids.owner })).error);
});
test("a client cannot write into or review another client's work", async () => {
  assert.ok((await a.from("comments").insert({ client_id: ids.B.c, body: "x" })).error); assert.ok((await a.from("comments").insert({ client_id: ids.A.c, task_id: ids.B.t, body: "x" })).error, "must not attach to another client's task");
  assert.ok((await a.rpc("submit_review", { p_task: ids.B.t, p_file: null, p_decision: "approved", p_note: null })).error); assert.ok((await a.rpc("submit_review", { p_task: null, p_file: ids.B.f, p_decision: "approved", p_note: null })).error);
  assert.ok((await a.from("update_reads").insert({ update_id: ids.B.u, client_id: ids.A.c, profile_id: ids.usera })).error); assert.ok((await a.rpc("notify_client", { p_client: ids.B.c, p_title: "x", p_body: "" })).error);
});
test("a comment cannot be posted in someone else's name", async () => { must(await a.from("comments").insert({ client_id: ids.A.c, body: "signed", author_id: ids.owner })); assert.equal(must(await owner.from("comments").select("author_id").eq("body", "signed").single()).author_id, ids.usera); });
test("clients have no direct access to stored files, even their own", async () => { for (const x of [ids.A, ids.B]) { assert.ok((await a.storage.from("client-files").download(x.path)).error); assert.ok((await a.storage.from("client-files").createSignedUrl(x.path, 60)).error); } assert.ok((await a.storage.from("client-files").upload(`${ids.A.c}/y/b.txt`, new Blob(["x"]))).error); });
test("signed-out visitors get nothing", async () => { const n = createClient(url, pub, o); for (const t of [...TABLES, "clients", "profiles", "agencies", "internal_notes", "notifications", "invites"]) { const r = await n.from(t).select("*"); assert.ok(r.error || r.data.length === 0, t); } });
test("one agency cannot reach another", async () => {
  for (const t of TABLES) assert.ok(must(await rival.from(t).select("client_id")).every((x) => x.client_id === ids.R.c), t);
  assert.equal(must(await rival.from("tasks").update({ title: "x" }).eq("id", ids.A.t).select("id")).length, 0); assert.ok((await rival.from("tasks").insert({ client_id: ids.R.c, project_id: ids.R.p, title: "x", assignee_id: ids.team })).error); assert.ok((await rival.storage.from("client-files").download(ids.A.path)).error);
  assert.ok((await rival.from("files").insert({ client_id: ids.R.c, name: "steal", storage_path: ids.A.path })).error, "a file row must not point at another client's storage");
});
test("team members cannot manage clients, people or settings", async () => {
  assert.ok((await team.from("clients").insert({ agency_id: ids.ag1, slug: `z-${tag}`, company: "z", contact_name: "z", contact_email: "z" })).error); assert.equal((await team.from("clients").delete().eq("id", ids.B.c).select("id")).data?.length ?? 0, 0);
  assert.ok((await team.rpc("set_member", { p_id: ids.team, p_name: "x", p_title: null, p_role: "super_admin", p_active: true })).error); assert.ok((await team.from("invites").insert({ profile_id: ids.owner, token_hash: "h" + tag, expires_at: new Date().toISOString() })).error); assert.equal((await team.from("agencies").update({ name: "x" }).eq("id", ids.ag1).select("id")).data?.length ?? 0, 0);
});
test("approving finishes the task, records history and notifies the owner", async () => {
  must(await b.rpc("submit_review", { p_task: ids.B.t, p_file: null, p_decision: "approved", p_note: "ok" })); const t = must(await b.from("task_rows").select("status, completed_at").eq("id", ids.B.t).single()); assert.equal(t.status, "completed"); assert.ok(t.completed_at);
  assert.equal(must(await b.from("project_stats").select("progress").single()).progress, 100); assert.ok(must(await owner.from("notifications").select("kind")).some((n) => n.kind === "client_review")); assert.equal((await b.from("reviews").delete().eq("client_id", ids.B.c)).error !== null, true);
});
test("permission switches are enforced by the database", async () => { must(await owner.from("clients").update({ can_approve: false, can_comment: false }).eq("id", ids.A.c)); assert.ok((await a.rpc("submit_review", { p_task: ids.A.t, p_file: null, p_decision: "approved", p_note: null })).error); assert.ok((await a.from("comments").insert({ client_id: ids.A.c, body: "x" })).error); });
test("pausing a portal or revoking a login works instantly", async () => {
  must(await owner.from("clients").update({ portal_active: false }).eq("id", ids.A.c)); for (const t of [...TABLES, "clients"]) assert.equal(must(await a.from(t).select("*")).length, 0, t);
  must(await owner.rpc("set_member", { p_id: ids.userb, p_name: "b", p_title: null, p_role: "client", p_active: false })); for (const t of [...TABLES, "clients", "notifications"]) assert.equal(must(await b.from(t).select("*")).length, 0, t);
});

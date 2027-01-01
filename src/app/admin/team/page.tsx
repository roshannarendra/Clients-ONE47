import type { Metadata } from "next";
import { Mail, Pencil, Plus } from "lucide-react";
import { db } from "@/lib/supabase";
import { people, rows } from "@/lib/data";
import { staffScope } from "@/lib/session";
import type { Profile } from "@/lib/types";
import { createInvite } from "@/actions/auth";
import { deleteMember, saveMember, setMemberActive } from "@/actions/work";
import { Avatar, Badge, PageHead } from "@/components/bits";
import { Delete } from "@/components/forms";
import { Act, Field, FormDialog, InviteLink, Pick } from "@/components/ui";
export const metadata: Metadata = { title: "Team" };
const roles = [{ value: "team", label: "Team member" }, { value: "super_admin", label: "Owner" }];
const hint = "Team members manage all client work. Owners also manage clients, logins, the team and settings.";
const Form = ({ p }: { p?: Profile }) => <FormDialog title={p ? "Edit team member" : "Add a team member"} trigger={p ? <Pencil size={16} /> : <><Plus size={18} />Add team member</>} label={p ? `Edit ${p.full_name}` : undefined} className={p ? "icon-btn" : "btn btn-main"} action={saveMember} submit={p ? "Save" : "Add team member"} hidden={{ id: p?.id }}><Field label="Name" name="full_name" defaultValue={p?.full_name} />{!p && <Field label="Email" name="email" type="email" />}<Field label="Job title" name="title" defaultValue={p?.title ?? ""} /><Pick label="Role" name="role" options={roles} defaultValue={p?.role ?? "team"} hint={hint} /></FormDialog>;
export default async function Page() {
  const scope = await staffScope(); const list = [...(await people()).values()].filter((p) => p.role !== "client"); const s = await db();
  const load = rows<{ assignee_id: string }>(await s.from("tasks").select("assignee_id").in("status", ["in_progress", "under_review", "revision_required"]).not("assignee_id", "is", null));
  return <><PageHead title="Team" sub={scope.can.admin ? "Add someone, then send them a private link to sign in." : undefined}>{scope.can.admin && <Form />}</PageHead>
    <ul className="card">{list.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-wash px-5 py-4 first:border-0"><Avatar name={p.full_name} size={42} /><div className="min-w-0 flex-1 basis-52"><p className="font-medium">{p.full_name}{p.id === scope.me.id && " (you)"}</p><p className="truncate text-sm text-muted">{[p.title, p.email].filter(Boolean).join(", ")}</p></div><a className="link text-sm" href={`/admin/tasks?who=${p.id}`}>{load.filter((t) => t.assignee_id === p.id).length} ongoing</a><Badge tone={p.role === "super_admin" ? "blue" : "grey"}>{p.role === "super_admin" ? "Owner" : "Team member"}</Badge><Badge tone={!p.active ? "red" : p.user_id ? "green" : "orange"}>{!p.active ? "Access revoked" : p.user_id ? "Signed up" : "Not signed in yet"}</Badge>
      {scope.can.admin && <span className="flex flex-wrap items-center gap-1">{p.active && p.id !== scope.me.id && <><InviteLink create={createInvite.bind(null, p.id, false)} className="btn btn-sm">{p.user_id ? "Reset link" : "Get link"}</InviteLink><InviteLink email create={createInvite.bind(null, p.id, true)} className="btn btn-sm"><Mail size={15} />Email link</InviteLink></>}<Form p={p} />{p.id !== scope.me.id && (p.active ? <Act run={setMemberActive.bind(null, p.id, false)} className="btn btn-sm btn-bad" confirm={{ title: `Revoke ${p.full_name}'s access?`, body: "They are locked out straight away. Their tasks and history stay.", yes: "Revoke access" }}>Revoke</Act> : <><Act run={setMemberActive.bind(null, p.id, true)} className="btn btn-sm">Restore</Act><Delete what="person" name={p.full_name} run={deleteMember.bind(null, p.id)} body="Their tasks become unassigned. This cannot be undone." /></>)}</span>}</li>)}</ul></>;
}

import { addComment, addNote, deleteComment, deleteNote } from "@/actions/work";
import { people } from "@/lib/data";
import { fmtTime } from "@/lib/format";
import type { Scope } from "@/lib/session";
import type { Comment } from "@/lib/types";
import { Avatar } from "./bits";
import { Delete } from "./forms";
import { ActionForm, Area } from "./ui";

export async function Talk({ scope, list, target, ask = "Write a comment", empty }: { scope: Scope; list: Comment[]; target: { client_id: string; task_id?: string; update_id?: string; file_id?: string }; ask?: string; empty?: string }) {
  const who = await people();
  return (
    <div className="grid gap-4">
      {!list.length && empty && <p className="text-muted">{empty}</p>}
      {list.length > 0 && <ul className="grid gap-4">{list.map((c) => { const a = c.author_id ? who.get(c.author_id) : undefined; const mine = c.author_id === scope.me.id; return (
        <li key={c.id} className="group flex gap-3"><Avatar name={a?.full_name ?? "Former member"} />
          <div className="min-w-0 flex-1"><p className="text-sm"><b>{mine ? "You" : a?.full_name ?? "Former member"}</b> <span className="text-muted">{a && a.role !== "client" ? scope.agency.name : a ? "Client" : ""} {fmtTime(c.created_at, scope.agency.timezone)}</span></p>
            <p className={`mt-1 w-fit max-w-full whitespace-pre-wrap break-words rounded-2xl rounded-tl-md px-4 py-2.5 ${a?.role === "client" ? "bg-wash" : "bg-[#e4e7ff]"}`}>{c.body}</p></div>
          {scope.can.manage && <Delete what="comment" name={c.body.slice(0, 40)} run={deleteComment.bind(null, c.id)} />}</li>); })}</ul>}
      {scope.can.comment ? <ActionForm action={addComment} submit="Send" reset hidden={target} className="grid gap-2"><Area label={ask} name="body" hideLabel placeholder={ask} rows={2} className="[&_textarea]:!min-h-[64px]" /></ActionForm>
        : scope.preview ? <p className="text-sm text-muted">Replying is off while you preview the client view.</p> : null}
    </div>
  );
}
type Note = { id: string; body: string; author_id: string | null; created_at: string };
/** Only rendered in the admin area. The notes table itself also refuses client logins. */
export async function Notes({ scope, list, clientId, taskId }: { scope: Scope; list: Note[]; clientId: string; taskId?: string }) {
  const who = await people();
  return (
    <div className="grid gap-4">{list.length > 0 && <ul className="grid gap-3">{list.map((n) => <li key={n.id} className="flex items-start gap-3 rounded-2xl bg-[#fff6dd] px-4 py-3"><div className="min-w-0 flex-1"><p className="whitespace-pre-wrap break-words">{n.body}</p><p className="mt-1 text-sm text-muted">{(n.author_id && who.get(n.author_id)?.full_name) || "Former member"}, {fmtTime(n.created_at, scope.agency.timezone)}</p></div><Delete what="note" name={n.body.slice(0, 40)} run={deleteNote.bind(null, n.id)} /></li>)}</ul>}
      <ActionForm action={addNote} submit="Save note" reset hidden={{ client_id: clientId, task_id: taskId }} className="grid gap-2"><Area label="Internal note" name="body" hideLabel placeholder="Only your team can see this" rows={2} className="[&_textarea]:!min-h-[64px]" /></ActionForm></div>
  );
}

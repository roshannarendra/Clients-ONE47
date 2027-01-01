import { CheckCheck } from "lucide-react";
import { db } from "@/lib/supabase";
import { clients, only, opts, PAGE, people, projects, rows } from "@/lib/data";
import { fmtTime } from "@/lib/format";
import { one, type Scope, type Search } from "@/lib/session";
import { UPDATE_KIND, type Comment, type FileRow } from "@/lib/types";
import { acknowledgeUpdate, deleteUpdate } from "@/actions/work";
import { Avatar, Badge, Empty, Pager, type Tone } from "@/components/bits";
import { Delete, FileForm, UpdateForm, type UpdateRow } from "@/components/forms";
import { FileButtons, FileGlyph } from "@/components/files";
import { Talk } from "@/components/talk";
import { Act, Filters } from "@/components/ui";

const tone: Record<string, Tone> = { completed: "green", current: "blue", development: "blue", blocker: "orange", upcoming: "sky", announcement: "grey" };
export async function UpdatesView({ scope, sp, path }: { scope: Scope; sp: Search; path: string }) {
  const s = await db(); const page = Math.max(1, parseInt(one(sp.page)) || 1), size = 15; const id = (v: string) => /^[0-9a-f-]{36}$/i.test(v);
  let q = only(s.from("updates").select("*"), scope.clientId); if (id(one(sp.project))) q = q.eq("project_id", one(sp.project)); if (id(one(sp.client)) && !scope.clientId) q = q.eq("client_id", one(sp.client)); if (one(sp.kind) in UPDATE_KIND) q = q.eq("kind", one(sp.kind));
  const list = rows<UpdateRow>(await q.order("created_at", { ascending: false }).range((page - 1) * size, page * size)); const shown = list.slice(0, size), ids = shown.map((u) => u.id);
  const [who, ps, cs, files, talk, reads] = await Promise.all([people(), projects(scope.clientId), scope.clientId ? [] : clients(), ...(ids.length ? [s.from("files").select("*").in("update_id", ids).then((r) => rows<FileRow>(r)), s.from("comments").select("*").in("update_id", ids).order("created_at").then((r) => rows<Comment>(r)), s.from("update_reads").select("*").in("update_id", ids).then((r) => rows<{ update_id: string; profile_id: string; read_at: string }>(r))] as const : [[], [], []] as [FileRow[], Comment[], { update_id: string; profile_id: string; read_at: string }[]])]);
  const pn = new Map(ps.map((p) => [p.id, p.name])), cn = new Map(cs.map((c) => [c.id, c.company]));
  return (
    <>
      <div className="mb-4"><Filters fields={[...(!scope.clientId ? [{ name: "client", label: "Any client", options: opts(cs) }] : []), { name: "project", label: "Any project", options: opts(ps) }, { name: "kind", label: "Any type", options: Object.entries(UPDATE_KIND).map(([value, label]) => ({ value, label })) }]} /></div>
      {!shown.length ? <div className="card"><Empty title="No updates to show" action={scope.can.manage ? <UpdateForm clientId={scope.clientId} /> : undefined}>Weekly and monthly progress updates appear here, newest first.</Empty></div> : <div className="grid max-w-4xl gap-4">{shown.map((u) => {
        const a = u.author_id ? who.get(u.author_id) : null, fs = files.filter((f) => f.update_id === u.id), rs = reads.filter((r) => r.update_id === u.id), mine = rs.some((r) => r.profile_id === scope.me.id);
        return (
          <article key={u.id} className="card p-5 sm:p-6">
            <div className="flex items-start gap-3"><Avatar name={a?.full_name ?? scope.agency.name} size={38} /><div className="min-w-0 flex-1"><p className="font-medium">{a?.full_name ?? "Former member"}</p><p className="text-sm text-muted">{fmtTime(u.created_at, scope.agency.timezone)}{cn.size ? ` for ${cn.get(u.client_id)}` : ""}</p></div>{scope.can.manage && <span className="flex"><UpdateForm update={u} /><Delete what="update" name={u.title} run={deleteUpdate.bind(null, u.id)} /></span>}</div>
            <h2 className="mt-4 text-xl">{u.title}</h2><p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"><Badge tone={tone[u.kind]}>{UPDATE_KIND[u.kind]}</Badge><span className="text-sm text-muted">{u.project_id ? pn.get(u.project_id) : "Whole account"}</span></p>
            <p className="mt-3 max-w-[70ch] whitespace-pre-wrap break-words text-[#33375a]">{u.body}</p>
            {fs.length > 0 && <ul className="mt-4 grid gap-2">{fs.map((f) => <li key={f.id} className="flex items-center gap-3"><FileGlyph f={f} /><span className="min-w-0 flex-1 truncate font-medium">{f.name}</span><FileButtons f={f} download={scope.can.download} /></li>)}</ul>}
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-wash pt-4">
              {scope.can.manage ? <><FileForm clientId={u.client_id} projectId={u.project_id ?? undefined} updateId={u.id} small /><span className="text-sm text-muted">{rs.length ? `Read by ${rs.map((r) => who.get(r.profile_id)?.full_name).join(", ")}` : "Not confirmed by the client yet"}</span></> : mine ? <span className="inline-flex items-center gap-2 text-sm font-medium text-good"><CheckCheck size={17} />You confirmed this</span> : !scope.preview && <Act run={acknowledgeUpdate.bind(null, u.id)} className="btn btn-sm"><CheckCheck size={16} />Confirm I have read this</Act>}
            </div>
            <details className="mt-3" open={talk.some((c) => c.update_id === u.id)}><summary className="link w-fit">{(() => { const n = talk.filter((c) => c.update_id === u.id).length; return n ? `${n} ${n === 1 ? "reply" : "replies"}` : "Reply"; })()}</summary><div className="mt-4"><Talk scope={scope} list={talk.filter((c) => c.update_id === u.id)} target={{ client_id: u.client_id, update_id: u.id }} ask="Reply to this update" /></div></details>
          </article>); })}<Pager page={page} more={list.length > size} path={path} sp={sp} /></div>}
    </>
  );
}
export { PAGE };

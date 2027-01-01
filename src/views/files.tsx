import Link from "next/link";
import { ChevronRight, Folder } from "lucide-react";
import { db } from "@/lib/supabase";
import { clients, only, PAGE, people, projects, rows } from "@/lib/data";
import { bytes, dayIn, fmtDay } from "@/lib/format";
import { one, type Scope, type Search } from "@/lib/session";
import { FILE_CATEGORIES, type Comment, type FileRow } from "@/lib/types";
import { deleteFile, requestFileApproval } from "@/actions/work";
import { ApprovalBadge, Empty, href, Pager } from "@/components/bits";
import { Delete, FileForm } from "@/components/forms";
import { FileButtons, FileGlyph, fileType } from "@/components/files";
import { Talk } from "@/components/talk";
import { Act, Dialog, Filters } from "@/components/ui";

/** Folders are made from each file's project and category, so nothing needs filing by hand. */
export async function FilesView({ scope, sp, path }: { scope: Scope; sp: Search; path: string }) {
  const s = await db(); const folder = one(sp.folder), cat = one(sp.category), search = one(sp.q), page = Math.max(1, parseInt(one(sp.page)) || 1); const inside = Boolean(folder || cat || search);
  const [ps, cs, who, index] = await Promise.all([projects(scope.clientId), scope.clientId ? [] : clients(), people(), only(s.from("files").select("client_id, project_id, category"), scope.clientId).then((r) => rows<Pick<FileRow, "client_id" | "project_id" | "category">>(r))]);
  const cn = new Map(cs.map((c) => [c.id, c.company])), pn = new Map(ps.map((p) => [p.id, p]));
  const key = (f: { project_id: string | null; client_id: string }) => f.project_id ?? `c-${f.client_id}`;
  const folders = [...new Map(index.map((f) => [key(f), f])).entries()].map(([k, f]) => ({ k, name: f.project_id ? pn.get(f.project_id)?.name ?? "Project" : "Whole account", client: cn.get(f.client_id), n: index.filter((x) => key(x) === k).length })).sort((a, b) => `${a.client}${a.name}`.localeCompare(`${b.client}${b.name}`));
  const now = folders.find((f) => f.k === folder);
  let q = only(s.from("files").select("*"), scope.clientId); const fid = folder.replace(/^c-/, ""); if (/^[0-9a-f-]{36}$/i.test(fid)) q = folder.startsWith("c-") ? q.eq("client_id", fid).is("project_id", null) : q.eq("project_id", fid);
  if (cat) q = q.eq("category", cat); if (search) q = q.ilike("name", `%${search.replace(/[%_\\]/g, "\\$&").slice(0, 80)}%`);
  const list = rows<FileRow>(await q.order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE)); const shown = list.slice(0, PAGE);
  const talk = shown.length ? rows<Comment>(await s.from("comments").select("*").in("file_id", shown.map((f) => f.id)).order("created_at")) : [];
  return (
    <>
      <div className="mb-5"><Filters search="Search files" fields={[{ name: "category", label: "Any category", options: FILE_CATEGORIES.map((v) => ({ value: v, label: v })) }]} /></div>
      {folder ? <nav aria-label="Folder" className="mb-4 flex items-center gap-2"><Link className="link" href={href(path, sp, { folder: null, page: null })}>All folders</Link><ChevronRight size={16} className="text-muted" /><b>{now?.client ? `${now.client}: ` : ""}{now?.name ?? "Folder"}</b></nav>
        : !inside && folders.length > 0 && <ul className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{folders.map((f) => <li key={f.k}><Link href={href(path, sp, { folder: f.k, page: null })} className="card flex items-center gap-4 p-4 hover:border-blue"><Folder size={26} className="flex-none text-blue" fill="#e4e7ff" /><span className="min-w-0"><span className="block truncate font-medium">{f.name}</span><span className="block truncate text-sm text-muted">{f.client ? `${f.client}, ` : ""}{f.n} {f.n === 1 ? "file" : "files"}</span></span></Link></li>)}</ul>}
      {!inside && shown.length > 0 && <h2 className="mb-3 text-lg">Latest files</h2>}
      <div className="card">{!shown.length ? <Empty title={inside ? "No files here" : "No files shared yet"} action={scope.can.manage ? <FileForm clientId={scope.clientId} /> : undefined}>{inside ? "Try another folder or clear the filters." : "Renders, designs, reports and final files will be kept here."}</Empty> : <ul>{shown.map((f) => { const t = talk.filter((c) => c.file_id === f.id); return (
        <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-wash px-4 py-3.5 first:border-0 sm:px-5"><FileGlyph f={f} />
          <div className="min-w-0 flex-1 basis-48"><p className="truncate font-medium">{f.name}</p>{f.description && <p className="truncate text-sm text-[#33375a]">{f.description}</p>}<p className="text-sm text-muted">{fileType(f)}{f.size ? `, ${bytes(f.size)}` : ""}. {cn.size ? `${cn.get(f.client_id)}. ` : ""}{f.category}. Shared {fmtDay(dayIn(scope.agency.timezone, f.created_at))}{f.uploaded_by ? ` by ${who.get(f.uploaded_by)?.full_name ?? "a former member"}` : ""}</p></div>
          <ApprovalBadge a={f.approval} />
          <span className="flex items-center"><Dialog title={f.name} className="btn btn-sm mr-1" trigger={t.length ? `${t.length} ${t.length === 1 ? "comment" : "comments"}` : "Comment"} label={`Comments on ${f.name}`}><Talk scope={scope} list={t} target={{ client_id: f.client_id, file_id: f.id }} empty="No comments yet." /></Dialog><FileButtons f={f} download={scope.can.download} />{scope.can.manage && <>{f.approval !== "pending" && <Act run={requestFileApproval.bind(null, f.id)} className="btn btn-sm">Ask for approval</Act>}<Delete what="file" name={f.name} run={deleteFile.bind(null, f.id)} /></>}</span></li>); })}</ul>}
        <Pager page={page} more={list.length > PAGE} path={path} sp={sp} /></div>
    </>
  );
}

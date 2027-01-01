"use client";
import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { addFile } from "@/actions/work";
import { browserDb } from "@/lib/browser";
import { bytes } from "@/lib/format";
import { FILE_CATEGORIES } from "@/lib/types";
import { ActionForm, Area, Dialog, Field, Pick, Switch, toast, useCloseDialog, type Option } from "./ui";

const MAX = 50 * 1024 * 1024;
const BLOCKED = /\.(exe|msi|bat|cmd|com|scr|js|mjs|vbs|ps1|sh|jar|apk|app|html?|xhtml|svg|php)$/i;
const guess = (f: File) => f.type.startsWith("image/") ? "Images" : f.type.startsWith("video/") ? "Videos" : /\.pdf$/i.test(f.name) ? "Reports" : /\.(pptx?|key)$/i.test(f.name) ? "Presentations" : /\.(psd|ai|fig|blend|ma|mb|aep|max|ztl|indd|sketch)$/i.test(f.name) ? "Design files" : "Documents";
type Fixed = { clientId?: string; projectId?: string; taskId?: string; updateId?: string };
type P = { clients: Option[]; projects: (Option & { client: string })[]; fixed: Fixed };

export function Upload({ trigger, className, ...p }: P & { trigger: React.ReactNode; className: string }) { return <Dialog title="Share a file" trigger={trigger} className={className}><Form {...p} /></Dialog>; }
function Form({ clients, projects, fixed }: P) {
  const close = useCloseDialog(); const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]); const [link, setLink] = useState(false); const [client, setClient] = useState(fixed.clientId ?? ""); const [step, setStep] = useState("");
  const pick = (list: FileList | null) => {
    const ok = [...(list ?? [])].filter((f) => { if (f.size > MAX) { toast(`${f.name} is ${bytes(f.size)}. The limit is 50 MB, so share it as a link instead.`, false); return false; } if (BLOCKED.test(f.name)) { toast(`${f.name} is a file type that is not allowed.`, false); return false; } return f.size > 0; });
    setFiles(ok);
  };
  const save = async (form: FormData) => {
    const str = (k: string) => String(form.get(k) ?? ""); const client_id = fixed.clientId ?? str("client_id");
    const base = { client_id, project_id: fixed.projectId ?? str("project_id"), task_id: fixed.taskId, update_id: fixed.updateId, description: str("description"), needs_approval: form.get("needs_approval") === "on" };
    if (!client_id) return { ok: false, errors: { client_id: "Choose a client." }, message: "Choose a client." };
    if (link) return addFile({ ...base, name: str("name"), external_url: str("external_url"), category: str("category") || "Website links" });
    if (!files.length) return { ok: false, message: "Choose a file first." };
    const left = [...files];
    for (const f of files) {
      setStep(`Uploading ${f.name}`);
      const path = `${client_id}/${crypto.randomUUID()}/${f.name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-120)}`;
      const s = browserDb().storage.from("client-files");
      const up = await s.upload(path, f, { contentType: f.type || "application/octet-stream" });
      if (up.error) { setStep(""); setFiles(left); return { ok: false, message: `${f.name} could not be uploaded. Try again.` }; }
      const r = await addFile({ ...base, name: f.name, category: str("category") || guess(f), mime: f.type, size: f.size, storage_path: path });
      if (!r.ok) { await s.remove([path]); setStep(""); setFiles(left); return r; }
      left.shift();
    }
    setStep("");
    return { ok: true, message: files.length === 1 ? "File shared" : `${files.length} files shared` };
  };
  return (
    <ActionForm action={save} submit={link ? "Share link" : "Share file"} onDone={close} cancel={close}>
      <div className="flex gap-2"><button type="button" aria-pressed={!link} className={`btn btn-sm ${!link ? "!bg-navy !text-white" : ""}`} onClick={() => setLink(false)}>Upload files</button><button type="button" aria-pressed={link} className={`btn btn-sm ${link ? "!bg-navy !text-white" : ""}`} onClick={() => setLink(true)}>Add a link</button></div>
      {link ? <><Field label="Name" name="name" /><Field label="Link" name="external_url" type="url" placeholder="https://" hint="Good for Figma, Drive, websites and files over 50 MB." /></>
        : <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}>
          <input ref={input} type="file" multiple className="sr-only" aria-label="Files to upload" tabIndex={-1} onChange={(e) => pick(e.target.files)} />
          <button type="button" onClick={() => input.current?.click()} className="grid w-full justify-items-center gap-1 rounded-2xl border-2 border-dashed border-[#c9cde0] bg-paper px-4 py-7 hover:border-blue"><UploadCloud size={26} className="text-blue" />{files.length ? <span className="font-medium">{files.map((f) => `${f.name} (${bytes(f.size)})`).join(", ")}</span> : <><span className="font-medium">Choose files or drop them here</span><span className="text-sm text-muted">Up to 50 MB each</span></>}</button>
        </div>}
      {!fixed.clientId && <Pick label="Client" name="client_id" options={clients} empty="Choose a client" value={client} onChange={(e) => setClient(e.target.value)} />}
      {!fixed.projectId && !fixed.taskId && client && <Pick label="Project" name="project_id" options={projects.filter((x) => x.client === client)} empty="Whole account" />}
      <Pick label="Category" name="category" options={FILE_CATEGORIES.map((v) => ({ value: v, label: v }))} empty="Choose for me" />
      <Area label="Description" name="description" rows={2} className="[&_textarea]:!min-h-[64px]" />
      <Switch name="needs_approval" label="Ask the client to approve this" />
      {step && <p role="status" className="text-sm text-muted">{step}</p>}
    </ActionForm>
  );
}

export function LogoUpload({ defaultPath, label }: { defaultPath?: string | null; label: string }) {
  const [path, setPath] = useState(defaultPath ?? ""); const [busy, setBusy] = useState(false); const input = useRef<HTMLInputElement>(null);
  const up = async (f?: File) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 2 * 1024 * 1024) return toast("Use a PNG, JPG or WebP image under 2 MB.", false);
    setBusy(true); const s = browserDb();
    const { data: me } = await s.rpc("my_space"); const to = `${me}/${crypto.randomUUID()}.${f.type.split("/")[1]}`;
    const r = await s.storage.from("brand").upload(to, f, { contentType: f.type }); setBusy(false);
    if (r.error) toast("The logo could not be uploaded. Only an owner can change logos.", false); else setPath(to);
  };
  return (
    <div><p className="mb-1.5 text-sm font-medium">{label}</p><input type="hidden" name="logo_path" value={path} />
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label={label} tabIndex={-1} onChange={(e) => up(e.target.files?.[0])} />
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {path && <img alt="Current logo" className="h-12 max-w-32 rounded-lg bg-navy object-contain p-1" src={`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/brand/${path}`} />}
        <button type="button" disabled={busy} className="btn btn-sm" onClick={() => input.current?.click()}>{busy ? "Uploading" : path ? "Change logo" : "Upload logo"}</button>{path && <button type="button" className="btn btn-sm" onClick={() => setPath("")}>Remove</button>}</div>
    </div>
  );
}

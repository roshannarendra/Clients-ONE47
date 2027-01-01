"use client";
import { createContext, use, useEffect, useId, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, CircleAlert, Copy, LoaderCircle, X } from "lucide-react";
import type { Result } from "@/lib/action";

type Action = (form: FormData) => Promise<Result>;

// Toasts
let push: (t: { ok: boolean; text: string }) => void = () => {};
export const toast = (text: string, ok = true) => push({ ok, text });
export function Toaster() {
  const [list, set] = useState<{ id: number; ok: boolean; text: string }[]>([]);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    push = (t) => { const id = Date.now() + Math.random(); set((l) => [...l.slice(-2), { ...t, id }]); setTimeout(() => set((l) => l.filter((x) => x.id !== id)), t.ok ? 4000 : 8000); };
  }, []);
  // A popover sits above open dialogs, so messages are never hidden behind one.
  useEffect(() => { const el = host.current; if (!el?.showPopover) return; if (el.matches(":popover-open")) el.hidePopover(); if (list.length) el.showPopover(); }, [list]);
  return (
    <div ref={host} popover="manual" role="status" aria-live="polite" className="fixed inset-auto bottom-5 left-1/2 m-0 w-[min(92vw,400px)] -translate-x-1/2 border-0 bg-transparent p-0">
      <div className="grid gap-2">{list.map((t) => (
        <div key={t.id} className="flex items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white">
          {t.ok ? <Check size={18} className="mt-px flex-none text-lime" /> : <CircleAlert size={18} className="mt-px flex-none text-[#ff8a8a]" />}{t.text}
        </div>))}</div>
    </div>
  );
}

function useRun() {
  const [busy, start] = useTransition();
  const router = useRouter();
  const run = (work: () => Promise<Result>, done?: (r: Result) => void) => start(async () => {
    let r: Result;
    try { r = await work(); } catch { r = { ok: false, message: "The connection dropped. Check your internet and try again." }; }
    if (r.message) toast(r.message, r.ok);
    done?.(r);
    if (r.ok) { if (r.go) router.push(r.go); router.refresh(); }
  });
  return [busy, run] as const;
}

// Forms
const Errors = createContext<Record<string, string>>({});
export function ActionForm({ action, submit = "Save", children, onDone, hidden, reset, cancel, className = "grid gap-4" }: { action: Action; submit?: string; children?: React.ReactNode; onDone?: (r: Result) => void; hidden?: Record<string, string | null | undefined>; reset?: boolean; cancel?: () => void; className?: string }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, run] = useRun();
  return (
    <form noValidate className={className} onSubmit={(e) => {
      e.preventDefault(); const el = e.currentTarget;
      run(() => action(new FormData(el)), (r) => { setErrors(r.errors ?? {}); if (r.ok) { if (reset) el.reset(); onDone?.(r); } else if (r.errors) setTimeout(() => el.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 30); });
    }}>
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v ?? ""} />)}
      <Errors value={errors}>{children}</Errors>
      <div className="flex justify-end gap-2 pt-1">
        {cancel && <button type="button" className="btn" onClick={cancel}>Cancel</button>}
        <button className="btn btn-main" disabled={busy}>{busy && <LoaderCircle size={16} className="animate-spin" />}{submit}</button>
      </div>
    </form>
  );
}
type FieldProps = { label: string; name: string; hint?: string; hideLabel?: boolean; className?: string };
function Shell({ label, name, hint, hideLabel, className, children }: FieldProps & { children: (p: { id: string; name: string; "aria-invalid": boolean; "aria-describedby"?: string }) => React.ReactNode }) {
  const id = useId(); const err = use(Errors)[name];
  return (
    <div className={`grid content-start gap-1.5 ${className ?? ""}`}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium"}>{label}</label>
      {children({ id, name, "aria-invalid": Boolean(err), "aria-describedby": err || hint ? id + "h" : undefined })}
      {(err || hint) && <p id={id + "h"} className={`text-[13px] ${err ? "text-bad" : "text-muted"}`}>{err ?? hint}</p>}
    </div>
  );
}
export function Field({ label, name, hint, hideLabel, className, ...rest }: FieldProps & React.InputHTMLAttributes<HTMLInputElement>) {
  return <Shell {...{ label, name, hint, hideLabel, className }}>{(p) => <input className="input" {...rest} {...p} />}</Shell>;
}
export function Area({ label, name, hint, hideLabel, className, ...rest }: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <Shell {...{ label, name, hint, hideLabel, className }}>{(p) => <textarea className="input" {...rest} {...p} />}</Shell>;
}
export type Option = { value: string; label: string };
export function Pick({ label, name, hint, hideLabel, className, options, empty, ...rest }: FieldProps & { options: Option[]; empty?: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <Shell {...{ label, name, hint, hideLabel, className }}>{(p) => <select className="input" {...rest} {...p}>{empty !== undefined && <option value="">{empty}</option>}{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}</Shell>;
}
export function Switch({ name, label, hint, defaultChecked, value, disabled }: { name: string; label: string; hint?: string; defaultChecked?: boolean; value?: string; disabled?: boolean }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-6 py-3">
      <span><span className="font-medium">{label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
      <input type="checkbox" role="switch" name={name} value={value} defaultChecked={defaultChecked} disabled={disabled} className="peer sr-only" />
      <span aria-hidden className="relative mt-0.5 h-6 w-11 flex-none rounded-full bg-[#b9bed6] transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-blue peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blue" />
    </label>
  );
}

// Dialogs
const CloseDialog = createContext<() => void>(() => {});
export const useCloseDialog = () => use(CloseDialog);
export function Dialog({ title, trigger, className = "btn", label, children, wide }: { title: string; trigger: React.ReactNode; className?: string; label?: string; children: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null); const [open, setOpen] = useState(false); const id = useId();
  useEffect(() => { if (open) ref.current?.showModal(); }, [open]);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className={className} aria-label={label} title={label} onClick={() => setOpen(true)}>{trigger}</button>
      {open && <dialog ref={ref} aria-labelledby={id} onClose={(e) => { if (e.target === ref.current) setOpen(false); }} className={`max-h-[92dvh] w-[calc(100vw-24px)] overflow-y-auto rounded-3xl bg-white p-0 text-left text-ink ${wide ? "max-w-4xl" : "max-w-xl"}`}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-white px-6 pb-3 pt-5"><h2 id={id} className="text-xl">{title}</h2><button type="button" className="icon-btn -mr-2" aria-label="Close" onClick={close}><X size={20} /></button></div>
        <div className="px-6 pb-6"><CloseDialog value={close}>{children}</CloseDialog></div>
      </dialog>}
    </>
  );
}
function DialogForm(p: Parameters<typeof ActionForm>[0]) { const close = useCloseDialog(); return <ActionForm {...p} cancel={close} onDone={close} />; }
/** A button that opens a form in a dialog and closes it once saved. */
export function FormDialog({ title, trigger, className, label, ...form }: { title: string; trigger: React.ReactNode; className?: string; label?: string } & Parameters<typeof ActionForm>[0]) {
  return <Dialog title={title} trigger={trigger} className={className} label={label}><DialogForm {...form} /></Dialog>;
}
export function Act({ run: work, children, className = "btn", label, confirm }: { run: () => Promise<Result>; children: React.ReactNode; className?: string; label?: string; confirm?: { title: string; body: string; yes: string } }) {
  const [busy, run] = useRun();
  if (!confirm) return <button type="button" className={className} aria-label={label} title={label} disabled={busy} onClick={() => run(work)}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : children}</button>;
  return <Dialog title={confirm.title} trigger={children} className={className} label={label}><p className="text-muted">{confirm.body}</p><Yes work={work} yes={confirm.yes} /></Dialog>;
}
function Yes({ work, yes }: { work: () => Promise<Result>; yes: string }) {
  const close = useCloseDialog(); const [busy, run] = useRun();
  return <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn" onClick={close}>Cancel</button><button type="button" disabled={busy} className="btn !bg-bad !text-white" onClick={() => run(work, (r) => r.ok && close())}>{busy && <LoaderCircle size={16} className="animate-spin" />}{yes}</button></div>;
}
export function CopyButton({ text, children = "Copy link", className = "btn" }: { text: string; children?: React.ReactNode; className?: string }) {
  return <button type="button" className={className} onClick={async () => { try { await navigator.clipboard.writeText(text); toast("Copied"); } catch { toast("Copying is blocked in this browser. Select the link and copy it.", false); } }}><Copy size={16} />{children}</button>;
}
export function InviteLink({ create, email, children, className = "btn" }: { create: () => Promise<Result>; email?: boolean; children: React.ReactNode; className?: string }) {
  const [url, setUrl] = useState<string>(); const [busy, run] = useRun(); const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (url) ref.current?.showModal(); }, [url]);
  return (<>
    <button type="button" className={className} disabled={busy} onClick={() => run(create, (r) => r.ok && !(email && r.message?.startsWith("Link emailed")) && setUrl(r.url))}>{busy && <LoaderCircle size={16} className="animate-spin" />}{children}</button>
    {url && <dialog ref={ref} onClose={() => setUrl(undefined)} className="w-[calc(100vw-24px)] max-w-xl rounded-3xl bg-white p-6 text-ink">
      <h2 className="text-xl">Private sign-up link</h2>
      <p className="mt-2 text-muted">Share this with one person. It works once and expires in 14 days. For safety it is only shown now, so copy it before closing.</p>
      <input readOnly value={url} aria-label="Private sign-up link" onFocus={(e) => e.target.select()} className="input my-4 bg-paper" />
      <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => ref.current?.close()}>Close</button><CopyButton text={url} className="btn btn-main" /></div>
    </dialog>}
  </>);
}

/** Side panel that is open while ?task= is in the address, so every task can be linked to. */
export function Sheet({ children, title }: { children: React.ReactNode; title: string }) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(); const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); }, []);
  const gone = (e: React.SyntheticEvent) => { if (e.target !== ref.current) return; const q = new URLSearchParams(sp); q.delete("task"); router.push(`${path}${q.size ? `?${q}` : ""}`, { scroll: false }); };
  return (
    <dialog ref={ref} aria-label={title} onClose={gone} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-[620px] overflow-y-auto bg-white p-0 text-left text-ink">
      <div className="p-5 sm:p-7"><button type="button" aria-label="Close" className="icon-btn float-right -mr-2 -mt-1" onClick={() => ref.current?.close()}><X size={20} /></button>{children}</div>
    </dialog>
  );
}

/** Keeps filters in the address bar, so a filtered view can be refreshed or shared. */
export function Filters({ fields, search }: { search?: string; fields: { name: string; label: string; type?: "date"; options?: Option[] }[] }) {
  const router = useRouter(), path = usePathname(), sp = useSearchParams(); const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const set = (k: string, v: string) => { const q = new URLSearchParams(window.location.search); if (v) q.set(k, v); else q.delete(k); q.delete("page"); router.replace(`${path}?${q}`, { scroll: false }); };
  const names = [...fields.map((x) => x.name), "q"]; const on = names.some((n) => sp.get(n));
  const clear = () => { const q = new URLSearchParams(sp); names.forEach((n) => q.delete(n)); router.replace(`${path}?${q}`, { scroll: false }); };
  return (
    <div className="flex flex-wrap items-end gap-2" role="search">
      {search && <input key={sp.get("q") ? "s" : "e"} type="search" aria-label={search} placeholder={search} defaultValue={sp.get("q") ?? ""} className="input !w-full sm:!w-56" onChange={(e) => { clearTimeout(timer.current); const v = e.target.value; timer.current = setTimeout(() => set("q", v), 350); }} />}
      {fields.map((x) => x.options
        ? <select key={x.name} aria-label={x.label} value={sp.get(x.name) ?? ""} onChange={(e) => set(x.name, e.target.value)} className="input !w-[calc(50%-4px)] sm:!w-auto sm:max-w-48"><option value="">{x.label}</option>{x.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : <label key={x.name} className="grid w-[calc(50%-4px)] gap-0.5 text-[13px] text-muted sm:w-auto">{x.label}<input type="date" value={sp.get(x.name) ?? ""} onChange={(e) => set(x.name, e.target.value)} className="input" /></label>)}
      {on && <button type="button" className="btn" onClick={clear}>Clear filters</button>}
    </div>
  );
}
export function StatusPicker({ value, options, save }: { value: string; options: Option[]; save: (v: string) => Promise<Result> }) {
  const [busy, run] = useRun();
  return <select aria-label="Status" disabled={busy} value={value} onChange={(e) => { const v = e.target.value; run(() => save(v)); }} className="input !w-auto">{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
}

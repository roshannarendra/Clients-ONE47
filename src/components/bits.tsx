import Link from "next/link";
import { initials, logoUrl } from "@/lib/format";
import { PRIORITY, STATUS, type FileRow, type Priority, type Status } from "@/lib/types";
import type { Search } from "@/lib/session";

export const href = (path: string, sp: Search, change: Record<string, string | null>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ...change })) { const x = Array.isArray(v) ? v[0] : v; if (x) q.set(k, x); }
  return q.size ? `${path}?${q}` : path;
};
const tones = { grey: "bg-wash text-[#454a6b]", blue: "bg-[#e4e7ff] text-[#2b3bd0]", sky: "bg-[#dcf0ff] text-[#0b5e99]", lime: "bg-lime text-navy", green: "bg-[#dcf5e8] text-good", orange: "bg-[#ffe9dc] text-warn", red: "bg-[#fde3e7] text-bad" };
export type Tone = keyof typeof tones;
export const Badge = ({ tone = "grey", children }: { tone?: Tone; children: React.ReactNode }) => <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-medium ${tones[tone]}`}>{children}</span>;
const st: Record<Status, Tone> = { not_started: "grey", upcoming: "sky", in_progress: "blue", under_review: "blue", awaiting_approval: "lime", revision_required: "orange", completed: "green", on_hold: "grey" };
export const StatusBadge = ({ s }: { s: Status }) => <Badge tone={st[s]}>{STATUS[s]}</Badge>;
const pr: Record<Priority, [number, string]> = { low: [1, "#8a90b3"], medium: [2, "#3a4efb"], high: [3, "#b4480f"], urgent: [4, "#c21f3a"] };
export const PriorityMark = ({ p }: { p: Priority }) => <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm"><span aria-hidden className="flex items-end gap-[2px]">{[1, 2, 3, 4].map((i) => <i key={i} className="w-[3px] rounded-sm" style={{ height: 4 + i * 2.5, background: i <= pr[p][0] ? pr[p][1] : "#dee0ed" }} />)}</span>{PRIORITY[p]}</span>;
export const ApprovalBadge = ({ a }: { a: FileRow["approval"] }) => a === "not_needed" ? null : <Badge tone={a === "approved" ? "green" : a === "pending" ? "lime" : "orange"}>{a === "approved" ? "Approved" : a === "pending" ? "Awaiting approval" : "Revision required"}</Badge>;
export const Avatar = ({ name, size = 30 }: { name?: string | null; size?: number }) => <span aria-hidden className="inline-grid flex-none place-items-center rounded-full bg-navy font-bold text-lime" style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name || "?")}</span>;
export const Logo = ({ path, name, size = 40 }: { path?: string | null; name: string; size?: number }) => path
  // eslint-disable-next-line @next/next/no-img-element
  ? <img src={logoUrl(path)!} alt="" width={size} height={size} className="flex-none rounded-xl border border-line bg-white object-contain" style={{ width: size, height: size }} />
  : <span aria-hidden className="inline-grid flex-none place-items-center rounded-xl bg-wash font-display font-semibold text-navy" style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials(name)}</span>;
export const AgencyLogo = ({ path, name, h = 30 }: { path?: string | null; name: string; h?: number }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={path ? logoUrl(path)! : "/brand/logo-one47.png"} alt={name} style={{ height: h, maxWidth: 180 }} className="w-auto object-contain object-left" />);
export const Bar = ({ value, label, dark }: { value: number; label: string; dark?: boolean }) => <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className={`h-2 overflow-hidden rounded-full ${dark ? "bg-white/15" : "bg-wash"}`}><div className={`h-full rounded-full ${dark ? "bg-lime" : "bg-blue"}`} style={{ width: `${value}%` }} /></div>;
export const Empty = ({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) => <div className="grid justify-items-center gap-1 px-6 py-12 text-center"><p className="font-display text-lg font-semibold">{title}</p>{children && <p className="max-w-[46ch] text-muted">{children}</p>}{action && <div className="mt-4">{action}</div>}</div>;
export const PageHead = ({ title, children, sub }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) => <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-[28px] leading-tight sm:text-[32px]">{title}</h1>{sub && <p className="mt-1 max-w-[65ch] text-muted">{sub}</p>}</div>{children && <div className="flex flex-wrap gap-2">{children}</div>}</header>;
export const Card = ({ title, action, children, className = "", pad = true }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; pad?: boolean }) => <section className={`card min-w-0 ${className}`}>{title && <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-5 pt-3"><h2 className="text-lg">{title}</h2>{action}</div>}<div className={pad ? "p-5 pt-3" : ""}>{children}</div></section>;
export const Tabs = ({ items, active, label }: { label: string; active: string; items: { id: string; label: string; href: string; count?: number }[] }) => <nav aria-label={label} className="scroll-x -mx-4 mb-5 flex gap-1 px-4 sm:mx-0 sm:px-0">{items.map((t) => <Link key={t.id} href={t.href} scroll={false} aria-current={t.id === active ? "page" : undefined} className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-medium ${t.id === active ? "bg-navy text-white" : "text-muted hover:bg-wash hover:text-ink"}`}>{t.label}{t.count !== undefined && <span className={`tabular-nums ${t.id === active ? "text-lime" : ""}`}>{t.count}</span>}</Link>)}</nav>;
export const Pager = ({ page, more, path, sp }: { page: number; more: boolean; path: string; sp: Search }) => page > 1 || more ? <nav aria-label="Pages" className="flex items-center justify-between border-t border-wash px-5 py-3"><span className="text-sm text-muted">Page {page}</span><span className="flex gap-2">{page > 1 && <Link className="btn btn-sm" href={href(path, sp, { page: page > 2 ? String(page - 1) : null })}>Previous</Link>}{more && <Link className="btn btn-sm" href={href(path, sp, { page: String(page + 1) })}>Next</Link>}</span></nav> : null;

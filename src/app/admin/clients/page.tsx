import type { Metadata } from "next";
import Link from "next/link";
import { clients, people, stats, sum, team, opts } from "@/lib/data";
import { ago } from "@/lib/format";
import { health } from "@/lib/health";
import { one, staffScope, type Search } from "@/lib/session";
import { Badge, Empty, Logo, PageHead } from "@/components/bits";
import { ClientForm } from "@/components/forms";
import { Filters } from "@/components/ui";
export const metadata: Metadata = { title: "Clients" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const scope = await staffScope(), sp = await searchParams; const [cs, who, st, tm] = await Promise.all([clients(), people(), stats(), team()]);
  const q = one(sp.q).toLowerCase(), sort = one(sp.sort);
  const logins = (id: string) => [...who.values()].filter((p) => p.client_id === id);
  const access = (c: (typeof cs)[number]) => { const l = logins(c.id).filter((p) => p.active); return !c.portal_active ? ["paused", "Paused", "grey"] as const : l.some((p) => p.user_id) ? ["active", "Active", "green"] as const : ["invite", "Not signed in yet", "orange"] as const; };
  const list = cs.map((c) => { const mine = st.filter((x) => x.client_id === c.id); return { c, n: sum(mine), h: health(mine), a: access(c) }; })
    .filter(({ c, h, a }) => (!q || `${c.company} ${c.contact_name} ${c.contact_email}`.toLowerCase().includes(q)) && (!one(sp.manager) || c.manager_id === one(sp.manager)) && (!one(sp.status) || h.key === one(sp.status)) && (!one(sp.access) || a[0] === one(sp.access)))
    .sort((x, y) => sort === "activity" ? y.c.last_activity_at.localeCompare(x.c.last_activity_at) : sort === "active" ? y.n.active - x.n.active : sort === "newest" ? y.c.created_at.localeCompare(x.c.created_at) : x.c.company.localeCompare(y.c.company));
  return (
    <><PageHead title="Clients">{scope.can.admin && <ClientForm />}</PageHead>
      {!cs.length ? <div className="card"><Empty title="Add your first client" action={scope.can.admin ? <ClientForm /> : undefined}>Each client gets a private dashboard with their own projects, files and updates.</Empty></div> : <>
        <div className="mb-4"><Filters search="Search clients" fields={[{ name: "status", label: "Any status", options: [["track", "On track"], ["waiting", "Waiting for client"], ["attention", "Has overdue work"], ["done", "All completed"], ["none", "No projects"]].map(([value, label]) => ({ value, label })) }, { name: "manager", label: "Any manager", options: opts(tm) }, { name: "access", label: "Any access", options: [["active", "Active"], ["invite", "Not signed in yet"], ["paused", "Paused"]].map(([value, label]) => ({ value, label })) }, { name: "sort", label: "Sort by name", options: [["activity", "Last activity"], ["active", "Most active projects"], ["newest", "Newest"]].map(([value, label]) => ({ value, label })) }]} /></div>
        <div className="card overflow-hidden">{!list.length ? <Empty title="No clients match">Clear a filter to see more.</Empty> : <>
          <table className="hidden w-full xl:table"><thead><tr>{["Client", "Contact", "Account manager", "Active projects", "Status", "Last activity", "Portal"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead><tbody>{list.map(({ c, n, h, a }) => <tr key={c.id} className="hover:bg-paper"><td className="td"><Link href={`/admin/clients/${c.id}`} className="flex items-center gap-3 font-medium hover:underline"><Logo path={c.logo_path} name={c.company} />{c.company}</Link></td><td className="td">{c.contact_name}<span className="block text-sm text-muted">{c.contact_email}</span></td><td className="td">{(c.manager_id && who.get(c.manager_id)?.full_name) || <span className="text-muted">No one yet</span>}</td><td className="td tabular-nums">{n.active}</td><td className="td"><Badge tone={h.tone}>{h.label}</Badge></td><td className="td whitespace-nowrap text-sm">{ago(c.last_activity_at)}</td><td className="td"><Badge tone={a[2]}>{a[1]}</Badge></td></tr>)}</tbody></table>
          <ul className="xl:hidden">{list.map(({ c, n, h, a }) => <li key={c.id} className="border-t border-wash first:border-0"><Link href={`/admin/clients/${c.id}`} className="flex gap-4 px-5 py-4"><Logo path={c.logo_path} name={c.company} size={44} /><span className="min-w-0 flex-1"><span className="block font-medium">{c.company}</span><span className="block truncate text-sm text-muted">{c.contact_name}, {c.contact_email}</span><span className="block text-sm text-muted">{n.active} active, last activity {ago(c.last_activity_at)}</span><span className="mt-2 flex flex-wrap gap-2"><Badge tone={h.tone}>{h.label}</Badge><Badge tone={a[2]}>Portal: {a[1]}</Badge></span></span></Link></li>)}</ul></>}</div></>}
    </>);
}

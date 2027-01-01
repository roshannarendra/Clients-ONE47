import Link from "next/link";
import { Eye, FlaskConical } from "lucide-react";
import { db } from "@/lib/supabase";
import { rows, waiting as waitingFor } from "@/lib/data";
import { ago, initials, logoUrl } from "@/lib/format";
import type { Scope } from "@/lib/session";
import { deleteDemo, switchWorkspace } from "@/actions/work";
import { Shell, type NavItem } from "./shell";
import { Act } from "./ui";

/** Sidebar and top bar for both dashboards. */
export async function Frame({ scope, children }: { scope: Scope; children: React.ReactNode }) {
  const s = await db(); const { base, agency, me, client } = scope;
  const [notes, unread, waiting, spaces] = await Promise.all([
    s.from("notifications").select("id,title,body,created_at,read_at").order("created_at", { ascending: false }).limit(6).then((r) => rows<{ id: string; title: string; body: string | null; created_at: string; read_at: string | null }>(r)),
    s.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null).then((r) => r.count ?? 0), waitingFor(scope.clientId),
    agency.is_demo ? s.from("profiles").select("id, agency_id").eq("user_id", me.user_id!).then((r) => rows<{ id: string; agency_id: string }>(r)) : []]);
  const live = spaces.find((p) => p.agency_id !== agency.id);
  const nav: NavItem[] = scope.kind === "admin" ? [
    { href: base, label: "Overview", icon: "home" }, { href: `${base}/clients`, label: "Clients", icon: "clients" }, { href: `${base}/projects`, label: "Projects", icon: "projects" }, { href: `${base}/tasks`, label: "Tasks", icon: "tasks" }, { href: `${base}/calendar`, label: "Calendar", icon: "calendar" }, { href: `${base}/updates`, label: "Updates", icon: "updates" }, { href: `${base}/files`, label: "Files", icon: "files" }, { href: `${base}/approvals`, label: "Approvals", icon: "approvals" }, { href: `${base}/messages`, label: "Messages", icon: "messages" }, { href: `${base}/reports`, label: "Reports", icon: "reports" }, { href: `${base}/team`, label: "Team", icon: "team" }, ...(scope.can.admin ? [{ href: `${base}/settings`, label: "Settings", icon: "settings" } as NavItem] : []),
  ] : [
    { href: base, label: "Overview", icon: "home" }, { href: `${base}/tasks`, label: "Tasks", icon: "tasks" }, { href: `${base}/timeline`, label: "Timeline", icon: "projects" }, { href: `${base}/approvals`, label: "Approvals", icon: "approvals", count: waiting }, { href: `${base}/updates`, label: "Updates", icon: "updates" }, { href: `${base}/files`, label: "Files", icon: "files" }, { href: `${base}/messages`, label: "Messages", icon: "messages" }, { href: `${base}/calendar`, label: "Calendar", icon: "calendar" }, ...(scope.can.reports ? [{ href: `${base}/reports`, label: "Reports", icon: "reports" } as NavItem] : []),
  ];
  const strip = "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 text-sm sm:px-6 lg:px-8";
  return (
    <Shell nav={nav} base={base} logo={logoUrl(agency.logo_path) ?? "/brand/logo-one47.png"} logoAlt={agency.name} name={me.full_name} avatar={initials(me.full_name)} sub={client?.company ?? agency.name} unread={unread}
      notes={notes.map((n) => ({ id: n.id, title: n.title, body: n.body, when: ago(n.created_at), unread: !n.read_at }))}
      banner={<>{agency.is_demo && <div className={`${strip} bg-lime text-navy`}><FlaskConical size={17} /><span className="flex-1"><b>Demo workspace.</b> Everything here is sample data, kept apart from your real clients.</span>{live && <Act run={switchWorkspace.bind(null, live.id)} className="font-bold underline underline-offset-4">Back to live workspace</Act>}<Act run={deleteDemo} className="underline underline-offset-4" confirm={{ title: "Delete the demo workspace?", body: "All sample clients, projects and files are removed. Your real data is not touched.", yes: "Delete demo" }}>Delete demo</Act></div>}
        {scope.preview && <div className={`${strip} bg-ink text-white`}><Eye size={17} className="text-lime" /><span className="flex-1">You are previewing what {client!.company} sees. Actions are turned off.</span><Link href={`/admin/clients/${client!.id}`} className="font-bold underline underline-offset-4">Exit preview</Link></div>}</>}
      foot={scope.kind === "portal" ? <p className="text-sm text-white/65">Need help?<br />{agency.email ? <a className="font-medium text-white hover:underline" href={`mailto:${agency.email}`}>{agency.email}</a> : "Send us a message."}</p> : undefined}>
      {children}
    </Shell>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download, Eye, Mail, Send } from "lucide-react";
import { db } from "@/lib/supabase";
import { clients, people, rows, stats, sum } from "@/lib/data";
import { ago, dayIn, fmtTime } from "@/lib/format";
import { health } from "@/lib/health";
import { one, staffScope, type Scope, type Search } from "@/lib/session";
import type { Client } from "@/lib/types";
import { createInvite } from "@/actions/auth";
import { deleteClient, deleteMember, notifyClient, saveAccess, saveMember, setMemberActive } from "@/actions/work";
import { Badge, Card, Logo, Tabs } from "@/components/bits";
import { ClientForm, Delete, EventForm, FileForm, ProjectForm, TaskForm, UpdateForm } from "@/components/forms";
import { Notes } from "@/components/talk";
import { Act, ActionForm, Area, CopyButton, Field, FormDialog, InviteLink, Switch } from "@/components/ui";
import { Track } from "@/components/track";
import { ApprovalsView } from "@/views/approvals";
import { CalendarView } from "@/views/calendar";
import { FilesView } from "@/views/files";
import { ActivityFeed, MessagesView } from "@/views/messages";
import { Figures, ReportsView } from "@/views/reports";
import { TasksView } from "@/views/tasks";
import { TimelineView, trackItems } from "@/views/timeline";
import { UpdatesView } from "@/views/updates";

const TABS = [["overview", "Overview"], ["projects", "Projects"], ["tasks", "Tasks"], ["updates", "Updates"], ["files", "Files"], ["approvals", "Approvals"], ["messages", "Messages"], ["calendar", "Calendar"], ["reports", "Reports"], ["notes", "Internal notes"], ["access", "Access"]] as const;
export const metadata: Metadata = { title: "Client" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  const { id } = await params, sp = await searchParams; const base = await staffScope(); const client = (await clients()).find((c) => c.id === id); if (!client) notFound();
  const scope: Scope = { ...base, clientId: id, client }; const tab = TABS.find((t) => t[0] === one(sp.tab))?.[0] ?? "overview", path = `/admin/clients/${id}`, tz = scope.agency.timezone; const h = health(await stats(id));
  const tool = { projects: <ProjectForm clientId={id} tz={tz} />, tasks: <TaskForm clientId={id} tz={tz} />, updates: <UpdateForm clientId={id} />, files: <FileForm clientId={id} />, calendar: <EventForm clientId={id} agency={scope.agency} />, reports: <a className="btn btn-main" href={`/reports/pdf?client=${id}`}><Download size={17} />Export PDF</a> }[tab as string];
  return (
    <>
      <header className="mb-6 flex flex-wrap items-center gap-4"><Logo path={client.logo_path} name={client.company} size={56} /><div className="min-w-0 flex-1 basis-60"><h1 className="text-[28px] leading-tight sm:text-[32px]">{client.company}</h1><p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted"><Badge tone={h.tone}>{h.label}</Badge>{client.contact_name}<a className="link" href={`mailto:${client.contact_email}`}>{client.contact_email}</a></p></div>
        <div className="flex flex-wrap gap-2"><a className="btn" href={`/portal/${client.slug}`}><Eye size={17} />Preview portal</a><FormDialog title={`Notify ${client.company}`} trigger={<><Send size={16} />Notify</>} action={notifyClient} submit="Send notification" hidden={{ client_id: id }}><Field label="Title" name="title" /><Area label="Message" name="body" /></FormDialog>{tool}</div></header>
      <Tabs label="Client sections" active={tab} items={TABS.filter((t) => t[0] !== "access" || scope.can.admin).map(([k, label]) => ({ id: k, label, href: k === "overview" ? path : `${path}?tab=${k}` }))} />
      {tab === "overview" && <Overview scope={scope} />}
      {tab === "projects" && <TimelineView scope={scope} sp={sp} path={path} link={(p) => `/admin/projects/${p.id}`} />}
      {tab === "tasks" && <TasksView scope={scope} sp={sp} path={path} />}{tab === "updates" && <UpdatesView scope={scope} sp={sp} path={path} />}{tab === "files" && <FilesView scope={scope} sp={sp} path={path} />}
      {tab === "approvals" && <ApprovalsView scope={scope} />}{tab === "messages" && <MessagesView scope={scope} sp={sp} />}{tab === "calendar" && <CalendarView scope={scope} sp={sp} path={path} />}{tab === "reports" && <ReportsView scope={scope} />}
      {tab === "notes" && <NotesTab scope={scope} />}{tab === "access" && scope.can.admin && <Access scope={scope} client={client} />}
    </>);
}
async function Overview({ scope }: { scope: Scope }) {
  const n = sum(await stats(scope.clientId)); const items = await trackItems(scope.clientId);
  return <div className="grid gap-5">{items.length > 0 && <section className="rounded-3xl bg-navy p-5 sm:p-7"><Track items={items} today={dayIn(scope.agency.timezone)} link={(p) => `/admin/projects/${p.id}`} /></section>}<Figures items={[["Overall progress", `${n.progress}%`], ["Active projects", n.active, `${n.projects} in total`], ["Tasks completed", n.completed], ["In progress", n.ongoing], ["Awaiting approval", n.awaiting], ["Overdue", n.overdue]]} /><Card title="Latest activity"><ActivityFeed scope={scope} limit={10} /></Card></div>;
}
async function NotesTab({ scope }: { scope: Scope }) {
  const list = rows<{ id: string; body: string; author_id: string; created_at: string }>(await (await db()).from("internal_notes").select("*").eq("client_id", scope.clientId!).is("task_id", null).order("created_at"));
  return <Card title="Internal notes" className="max-w-3xl"><p className="mb-4 text-muted">Only your team can see these. They never appear in the client portal.</p><Notes scope={scope} list={list} clientId={scope.clientId!} /></Card>;
}
async function Access({ scope, client }: { scope: Scope; client: Client }) {
  const all = [...(await people()).values()].filter((p) => p.client_id === client.id); const inv = all.length ? rows<{ profile_id: string; expires_at: string; accepted_at: string | null; revoked_at: string | null }>(await (await db()).from("invites").select("profile_id, expires_at, accepted_at, revoked_at").in("profile_id", all.map((p) => p.id)).order("created_at", { ascending: false })) : [];
  const url = `${process.env.NEXT_PUBLIC_SITE_URL!.replace(/\/$/, "")}/portal/${client.slug}`; const now = new Date().toISOString();
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <div className="grid gap-5"><Card title="Portal address"><p className="mb-3 text-muted">This is {client.company}&apos;s permanent dashboard link. It only opens for people you have given a login.</p><div className="flex flex-wrap items-center gap-2"><code className="min-w-0 flex-1 basis-64 break-all rounded-xl bg-paper px-4 py-2.5 font-sans">{url}</code><CopyButton text={url} /></div></Card>
        <Card title="People with access" action={<FormDialog title="Add a login" trigger="Add person" className="btn btn-sm" action={saveMember} submit="Add person" hidden={{ client_id: client.id, role: "client" }}><Field label="Name" name="full_name" /><Field label="Email" name="email" type="email" /><Field label="Job title" name="title" /></FormDialog>}>
          <ul>{all.map((p) => { const open = inv.find((i) => i.profile_id === p.id && !i.accepted_at && !i.revoked_at && i.expires_at > now); return (
            <li key={p.id} className="border-t border-wash py-4 first:border-0 first:pt-0"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-medium">{p.full_name}</p><p className="text-sm text-muted">{p.email}</p></div><Badge tone={!p.active ? "red" : p.user_id ? "green" : open ? "sky" : "orange"}>{!p.active ? "Access revoked" : p.user_id ? "Signed up" : open ? "Link waiting" : "No link yet"}</Badge></div>
              {open && <p className="mt-1 text-sm text-muted">Link expires {fmtTime(open.expires_at, scope.agency.timezone)}</p>}
              <div className="mt-3 flex flex-wrap gap-2">{p.active && <><InviteLink create={createInvite.bind(null, p.id, false)} className="btn btn-main btn-sm">{p.user_id ? "Reset access link" : open ? "Regenerate link" : "Generate access link"}</InviteLink><InviteLink email create={createInvite.bind(null, p.id, true)} className="btn btn-sm"><Mail size={15} />Email link</InviteLink><Act run={setMemberActive.bind(null, p.id, false)} className="btn btn-sm btn-bad" confirm={{ title: `Revoke ${p.full_name}'s access?`, body: "They are locked out straight away and any unused link stops working. You can restore access later.", yes: "Revoke access" }}>Revoke</Act></>}{!p.active && <><Act run={setMemberActive.bind(null, p.id, true)} className="btn btn-sm">Restore access</Act><Delete what="person" name={p.full_name} run={deleteMember.bind(null, p.id)} /></>}</div></li>); })}</ul></Card></div>
      <div className="grid gap-5"><Card title="Portal and permissions"><ActionForm action={saveAccess} submit="Save access" hidden={{ id: client.id }}><div className="divide-y divide-wash"><Switch name="portal_active" label="Portal is active" hint="Turn off to pause access for everyone at this client." defaultChecked={client.portal_active} /><Switch name="can_approve" label="Approve work and request revisions" defaultChecked={client.can_approve} /><Switch name="can_comment" label="Send messages, comments and feedback" defaultChecked={client.can_comment} /><Switch name="can_download" label="Download files" hint="Previews stay available when this is off." defaultChecked={client.can_download} /><Switch name="can_see_reports" label="See reports" defaultChecked={client.can_see_reports} /></div></ActionForm></Card>
        <Card title="Client record"><p className="mb-4 text-muted">Last activity {ago(client.last_activity_at)}.</p><div className="flex flex-wrap gap-2"><ClientForm client={client} /><Delete text what="client" name={client.company} run={deleteClient.bind(null, client.id)} body="All of their projects, tasks, files, messages and logins are permanently deleted. To keep the history, pause the portal instead." /></div></Card></div>
    </div>);
}

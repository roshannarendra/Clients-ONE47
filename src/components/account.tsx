import { markRead, clearNotifications, saveAccount, saveMuted } from "@/actions/work";
import { setPassword } from "@/actions/auth";
import { db } from "@/lib/supabase";
import { rows } from "@/lib/data";
import { fmtTime } from "@/lib/format";
import type { Scope } from "@/lib/session";
import { NOTIFY_KINDS } from "@/lib/types";
import { Card, Empty, PageHead } from "./bits";
import { Act, ActionForm, Field, Switch } from "./ui";

export function AccountView({ scope }: { scope: Scope }) {
  const staff = scope.me.role !== "client";
  return <><PageHead title="Account settings" /><div className="grid max-w-5xl items-start gap-5 lg:grid-cols-2"><Card title="Your details"><ActionForm action={saveAccount} submit="Save profile"><Field label="Name" name="full_name" defaultValue={scope.me.full_name} /><Field label="Job title" name="title" defaultValue={scope.me.title ?? ""} /><div><p className="text-sm font-medium">Email</p><p className="text-muted">{scope.me.email}</p></div></ActionForm></Card>
    <Card title="Password"><ActionForm action={setPassword} submit="Change password" reset><Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." /></ActionForm></Card>
    <Prefs staff={staff} muted={scope.me.muted} /></div></>;
}
const Prefs = ({ staff, muted }: { staff: boolean; muted: string[] }) => { const kinds = NOTIFY_KINDS.filter((k) => k.who === (staff ? "staff" : "client")); return <Card title="What to notify me about"><ActionForm action={saveMuted} submit="Save choices"><div className="divide-y divide-wash">{kinds.map((k) => <div key={k.key}><input type="hidden" name="all" value={k.key} /><Switch name="on" value={k.key} label={k.label} defaultChecked={!muted.includes(k.key)} /></div>)}</div></ActionForm></Card>; };
export async function NotificationsView({ scope }: { scope: Scope }) {
  const list = rows<{ id: string; title: string; body: string | null; read_at: string | null; created_at: string }>(await (await db()).from("notifications").select("*").order("created_at", { ascending: false }).limit(100));
  return <><PageHead title="Notifications">{list.some((n) => !n.read_at) && <Act run={markRead.bind(null, null)}>Mark all as read</Act>}{list.some((n) => n.read_at) && <Act run={clearNotifications} confirm={{ title: "Clear read notifications?", body: "Unread ones stay. This cannot be undone.", yes: "Clear them" }}>Clear read</Act>}</PageHead>
    <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]"><div className="card overflow-hidden">{list.length ? <ul>{list.map((n) => <li key={n.id} className="flex items-start border-t border-wash first:border-0"><a href={`${scope.base}/notifications/open?id=${n.id}`} className="flex min-w-0 flex-1 gap-3 px-5 py-4 hover:bg-paper"><span aria-hidden className={`mt-2 size-2 flex-none rounded-full ${n.read_at ? "" : "bg-blue"}`} /><span className="min-w-0"><span className={`block ${n.read_at ? "" : "font-bold"}`}>{n.title}</span>{n.body && <span className="block text-[#33375a]">{n.body}</span>}<span className="text-sm text-muted">{fmtTime(n.created_at, scope.agency.timezone)}</span></span></a>{!n.read_at && <Act run={markRead.bind(null, n.id)} className="link mr-5 mt-4 text-sm">Mark read</Act>}</li>)}</ul> : <Empty title="You are all caught up">New activity will show here.</Empty>}</div><Prefs staff={scope.me.role !== "client"} muted={scope.me.muted} /></div></>;
}

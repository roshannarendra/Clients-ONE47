import Link from "next/link";
import { CheckCircle2, File, Flag, ListTodo, Megaphone, MessageSquare, ThumbsUp } from "lucide-react";
import { db } from "@/lib/supabase";
import { clients, only, people, rows } from "@/lib/data";
import { ago, fmtTime } from "@/lib/format";
import { one, type Scope, type Search } from "@/lib/session";
import type { Comment } from "@/lib/types";
import { Card, Empty, Logo } from "@/components/bits";
import { Talk } from "@/components/talk";

const icon: Record<string, typeof File> = { task: ListTodo, status: CheckCircle2, file: File, update: Megaphone, comment: MessageSquare, review: ThumbsUp, milestone: Flag };
export async function ActivityFeed({ scope, limit = 12 }: { scope: Scope; limit?: number }) {
  const [list, who, cs] = await Promise.all([only((await db()).from("activity").select("*").order("created_at", { ascending: false }).limit(limit), scope.clientId).then((r) => rows<{ id: string; client_id: string; actor_id: string | null; kind: string; summary: string; path: string | null; created_at: string }>(r)), people(), scope.clientId ? [] : clients()]);
  const cn = new Map(cs.map((c) => [c.id, c.company]));
  if (!list.length) return <p className="text-muted">Activity shows here as work happens.</p>;
  return <ol className="grid gap-4">{list.map((a) => { const I = icon[a.kind] ?? ListTodo; return <li key={a.id} className="flex gap-3"><I size={18} className="mt-0.5 flex-none text-blue" aria-hidden /><div className="min-w-0"><Link href={`${scope.base}/${a.kind === "milestone" && scope.kind === "admin" ? "projects" : a.path ?? ""}`} className="break-words hover:underline">{a.summary}</Link><p className="text-sm text-muted">{cn.size ? `${cn.get(a.client_id)}. ` : ""}{a.actor_id && who.get(a.actor_id) ? `${who.get(a.actor_id)!.full_name}, ` : ""}<time dateTime={a.created_at} title={fmtTime(a.created_at, scope.agency.timezone)}>{ago(a.created_at)}</time></p></div></li>; })}</ol>;
}
export async function MessagesView({ scope, sp }: { scope: Scope; sp: Search }) {
  const s = await db(); const cs = scope.clientId ? [] : await clients(); const id = scope.clientId ?? cs.find((c) => c.id === one(sp.client))?.id;
  const thread = (cid: string) => s.from("comments").select("*").eq("client_id", cid).is("task_id", null).is("update_id", null).is("file_id", null).order("created_at", { ascending: false }).limit(200).then((r) => rows<Comment>(r).reverse());
  const list = id ? await thread(id) : [];
  const last = scope.clientId ? [] : rows<Comment>(await s.from("comments").select("*").is("task_id", null).is("update_id", null).is("file_id", null).order("created_at", { ascending: false }).limit(500));
  const chat = id && <Card title={cs.find((c) => c.id === id)?.company ?? "Conversation"}><Talk scope={scope} list={list} target={{ client_id: id }} ask="Write a message" empty="Ask a question or share a thought. Replies appear here." /></Card>;
  if (scope.clientId) return <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">{chat}<Card title="Everything that happened"><ActivityFeed scope={scope} limit={40} /></Card></div>;
  if (!cs.length) return <div className="card"><Empty title="No conversations yet">Each client gets their own conversation once you add them.</Empty></div>;
  const order = [...cs].sort((a, b) => (last.find((m) => m.client_id === b.id)?.created_at ?? "").localeCompare(last.find((m) => m.client_id === a.id)?.created_at ?? ""));
  return <div className="grid items-start gap-5 lg:grid-cols-[320px_1fr]"><nav aria-label="Clients" className={`card overflow-hidden ${id ? "hidden lg:block" : ""}`}>{order.map((c) => { const m = last.find((x) => x.client_id === c.id); return <Link key={c.id} href={`/admin/messages?client=${c.id}`} aria-current={c.id === id ? "page" : undefined} className={`flex items-center gap-3 border-t border-wash px-4 py-3.5 first:border-0 ${c.id === id ? "bg-wash" : "hover:bg-paper"}`}><Logo path={c.logo_path} name={c.company} size={38} /><span className="min-w-0"><span className="block truncate font-medium">{c.company}</span><span className="block truncate text-sm text-muted">{m?.body ?? "No messages yet"}</span></span></Link>; })}</nav>{chat ? <div><Link className="link mb-3 inline-block lg:hidden" href="/admin/messages">All conversations</Link>{chat}</div> : <div className="card hidden lg:block"><Empty title="Choose a client">Pick a conversation on the left to read and reply.</Empty></div>}</div>;
}

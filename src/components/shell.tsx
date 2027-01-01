"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Bell, CalendarDays, ChartNoAxesColumn, ChevronDown, FolderOpen, LayoutGrid, ListTodo, LogOut, Megaphone, Menu, MessageSquare, Milestone, Settings, ShieldCheck, UserRound, Users, UsersRound, X } from "lucide-react";
import { logout } from "@/actions/auth";

const icons = { home: LayoutGrid, clients: Users, projects: Milestone, tasks: ListTodo, calendar: CalendarDays, updates: Megaphone, files: FolderOpen, approvals: ShieldCheck, messages: MessageSquare, reports: ChartNoAxesColumn, team: UsersRound, settings: Settings };
export type NavItem = { href: string; label: string; icon: keyof typeof icons; count?: number };
type Note = { id: string; title: string; body: string | null; when: string; unread: boolean };

export function Shell({ nav, base, logo, logoAlt, name, sub, avatar, unread, notes, banner, foot, children }: { nav: NavItem[]; base: string; logo: string; logoAlt: string; name: string; sub: string; avatar: string; unread: number; notes: Note[]; banner?: React.ReactNode; foot?: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname(), router = useRouter(); const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => { drawer.current?.close(); document.querySelectorAll<HTMLDetailsElement>("details[data-menu]").forEach((d) => (d.open = false)); }, [path]);
  // New activity shows up by itself, without reloading the page.
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === "visible" && !document.querySelector("dialog[open]")) router.refresh(); }, 60000); return () => clearInterval(t); }, [router]);
  useEffect(() => { const c = (e: Event) => document.querySelectorAll<HTMLDetailsElement>("details[data-menu][open]").forEach((d) => { if ((e as KeyboardEvent).key === "Escape" || (e.type === "click" && !d.contains(e.target as Node))) d.open = false; }); document.addEventListener("click", c); document.addEventListener("keydown", c); return () => { document.removeEventListener("click", c); document.removeEventListener("keydown", c); }; }, []);
  const active = (h: string) => (h === base ? path === h : path === h || path.startsWith(h + "/"));
  const Side = (
    <div className="on-navy flex h-full flex-col bg-navy text-white">
      <Link href={base} className="px-6 pb-7 pt-6"><img src={logo} alt={logoAlt} className="h-9 max-w-44 object-contain object-left" /></Link>
      <nav aria-label="Main" className="grid flex-1 content-start gap-0.5 overflow-y-auto px-3">{nav.map((n) => { const I = icons[n.icon], on = active(n.href); return <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium ${on ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/6 hover:text-white"}`}><I size={19} className={on ? "text-lime" : ""} aria-hidden /><span className="flex-1">{n.label}</span>{n.count ? <span className="min-w-6 rounded-full bg-lime px-1.5 text-center text-[13px] font-bold text-navy tabular-nums">{n.count}</span> : null}</Link>; })}</nav>
      {foot && <div className="p-4">{foot}</div>}
    </div>
  );
  return (
    <div className="min-h-dvh lg:pl-60">
      <a href="#main" className="btn btn-main fixed left-3 top-3 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 hidden w-60 lg:block">{Side}</aside>
      <dialog ref={drawer} aria-label="Menu" onClick={(e) => { if (e.target === drawer.current) drawer.current?.close(); }} className="m-0 h-dvh max-h-dvh w-[280px] max-w-[85vw] overflow-hidden p-0"><button type="button" aria-label="Close menu" className="absolute right-3 top-5 z-10 grid size-10 place-items-center rounded-full text-white" onClick={() => drawer.current?.close()}><X size={22} /></button>{Side}</dialog>
      <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-white px-4 sm:px-6 lg:px-8">
        <button type="button" aria-label="Open menu" className="icon-btn -ml-2 lg:hidden" onClick={() => drawer.current?.showModal()}><Menu size={22} /></button>
        <p className="min-w-0 flex-1 truncate font-medium">{sub}</p>
        <details data-menu className="relative"><summary className="icon-btn relative list-none [&::-webkit-details-marker]:hidden" aria-label={`Notifications, ${unread} unread`}><Bell size={20} />{unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-full bg-blue px-1 text-center text-[11px] font-bold leading-5 text-white">{unread > 99 ? "99+" : unread}</span>}</summary>
          <div className="card fixed inset-x-3 top-[68px] shadow-[0_14px_40px_rgb(13_15_28/0.14)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96"><p className="px-5 pb-2 pt-4 font-display text-lg font-semibold">Notifications</p>{notes.length ? <ul className="max-h-[60dvh] overflow-y-auto">{notes.map((n) => <li key={n.id} className="border-t border-wash"><a href={`${base}/notifications/open?id=${n.id}`} className="flex gap-3 px-5 py-3 hover:bg-paper"><span aria-hidden className={`mt-2 size-2 flex-none rounded-full ${n.unread ? "bg-blue" : ""}`} /><span className="min-w-0"><span className={`block ${n.unread ? "font-bold" : ""}`}>{n.title}</span>{n.body && <span className="block truncate text-sm text-muted">{n.body}</span>}<span className="text-sm text-muted">{n.when}{n.unread && <span className="sr-only">, unread</span>}</span></span></a></li>)}</ul> : <p className="px-5 pb-4 text-muted">You are all caught up.</p>}<Link href={`${base}/notifications`} className="link block border-t border-wash px-5 py-3">See all and choose what to receive</Link></div></details>
        <details data-menu className="relative"><summary className="flex min-h-10 list-none items-center gap-2 rounded-full p-1 pr-2 hover:bg-wash [&::-webkit-details-marker]:hidden" aria-label="Your account"><span className="grid size-8 place-items-center rounded-full bg-navy text-xs font-bold text-lime">{avatar}</span><span className="hidden max-w-40 truncate font-medium sm:block">{name}</span><ChevronDown size={16} className="text-muted" /></summary>
          <div className="card absolute right-0 top-12 w-56 p-2 shadow-[0_14px_40px_rgb(13_15_28/0.14)]"><Link href={`${base}/account`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-paper"><UserRound size={18} />Account settings</Link><button type="button" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-paper" onClick={async () => { await logout(); window.location.assign("/login"); }}><LogOut size={18} />Sign out</button></div></details>
      </header>
      {banner}
      <main id="main" className="mx-auto max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}

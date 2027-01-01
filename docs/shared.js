// Used by both the client page and the admin page.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
class Safe { constructor(s) { this.s = s; } }
/** Everything put into a template is escaped, unless it came from another h`` template. */
export const h = (t, ...v) => new Safe(t.reduce((a, s, i) => a + s + (i < v.length ? out(v[i]) : ""), ""));
const out = (x) => (x instanceof Safe ? x.s : Array.isArray(x) ? x.map(out).join("") : x === false || x == null ? "" : esc(x));
export const show = (el, x) => { el.innerHTML = out(x); };
export const link = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch { return ""; } };

const b64 = (b) => { let s = ""; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const toB64 = (text) => b64(new TextEncoder().encode(text));
export const fromB64 = (s) => new TextDecoder().decode(unb64(s.replace(/\s/g, "")));
const url = (s) => s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const newKey = () => url(b64(crypto.getRandomValues(new Uint8Array(16))));
const aes = (k, use) => crypto.subtle.importKey("raw", unb64(k.replace(/-/g, "+").replace(/_/g, "/").padEnd(24, "=")), "AES-GCM", false, [use]);
/** AES-GCM: without the key the file is unreadable, and any tampering is detected. */
export async function lock(data, key) { const iv = crypto.getRandomValues(new Uint8Array(12)); return JSON.stringify({ iv: b64(iv), data: b64(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(key, "encrypt"), new TextEncoder().encode(JSON.stringify(data)))) }); }
export async function unlock(text, key) { const f = JSON.parse(text); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(f.iv) }, await aes(key, "decrypt"), unb64(f.data)))); }

export const STATUS = { not_started: ["Not started", ""], upcoming: ["Upcoming", "sky"], in_progress: ["In progress", "blue"], under_review: ["Under review", "blue"], awaiting_approval: ["Awaiting your approval", "lime"], revision_required: ["Revision required", "orange"], completed: ["Completed", "green"], on_hold: ["On hold", ""] };
export const PRIORITY = { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" };
export const KIND = { completed: "Work completed", current: "Current activity", blocker: "Blocker", upcoming: "Coming up", announcement: "Announcement" };
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
export const date = (d, o = { day: "numeric", month: "short", year: "numeric" }) => (d ? new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(new Date(d + "T00:00:00Z")) : "No date");
export const day = (d) => date(d, { day: "numeric", month: "short" });
const gap = (a, b) => (Date.parse(b) - Date.parse(a)) / 864e5;
export const tag = (s) => h`<span class="tag ${STATUS[s][1]}">${STATUS[s][0]}</span>`;
export const late = (t) => t.due && t.due < today() && t.status !== "completed";
export const isOngoing = (t) => ["in_progress", "under_review", "revision_required"].includes(t.status);
export const isUpcoming = (t) => ["not_started", "upcoming"].includes(t.status);
export const progress = (tasks) => (tasks.length ? Math.round((100 * tasks.filter((t) => t.status === "completed").length) / tasks.length) : 0);
export const bar = (n, label) => h`<div class="bar" role="progressbar" aria-label="${label}" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="100"><i style="width:${n}%"></i></div>`;

/** All projects on one line, lined up against today. */
export function track(d) {
  const ps = d.projects.filter((p) => p.start && p.due); if (!ps.length) return "";
  const now = today(), all = [now, ...ps.flatMap((p) => [p.start, p.due])].sort(), a = all[0], b = all.at(-1), span = Math.max(1, gap(a, b)), x = (v) => Math.min(100, Math.max(0, (100 * gap(a, v)) / span)), t = x(now), marks = [];
  for (let m = new Date(a.slice(0, 8) + "01T00:00:00Z"), i = 0; i < 60; i++) { m.setUTCMonth(m.getUTCMonth() + 1); const s = m.toISOString().slice(0, 10); if (s > b) break; if (i % (span > 400 ? 3 : span > 200 ? 2 : 1) === 0 && Math.abs(x(s) - t) > 10 && x(s) < 95) marks.push([date(s, { month: "short" }), x(s)]); }
  return h`<div class="track"><div class="ax" aria-hidden="true">${marks.map(([l, p]) => h`<span style="left:${p}%">${l}</span>`)}<span class="t" style="left:${Math.min(94, Math.max(6, t))}%">Today</span></div><div class="now" style="left:${t}%"></div><ul>${ps.map((p) => { const n = progress(d.tasks.filter((k) => k.project === p.id)); return h`<li><div class="row between"><b>${p.name}</b><span class="small muted">${n}% complete, due ${day(p.due)}</span></div><div class="rail"><div style="left:${x(p.start)}%;width:${Math.max(1, x(p.due) - x(p.start))}%"><i style="width:${n}%"></i></div>${(p.milestones ?? []).map((m) => h`<span class="dia ${m.done ? "done" : m.due < now ? "late" : ""}" style="left:${x(m.due)}%" title="${m.title}, ${day(m.due)}"></span>`)}</div></li>`; })}</ul></div><p class="row key"><span><i class="dia done"></i>Milestone done</span><span><i class="dia"></i>Coming up</span><span><i class="dia late"></i>Delayed</span></p>`;
}
let timer; export function toast(text, ok = true) { const el = document.getElementById("toast"); show(el, h`<p class="${ok ? "" : "err"}">${text}</p>`); if (el.showPopover) { el.popover = "manual"; if (el.matches(":popover-open")) el.hidePopover(); el.showPopover(); } clearTimeout(timer); timer = setTimeout(() => { el.textContent = ""; }, ok ? 3500 : 8000); }
export const gate = (title, body) => h`<main class="gate"><div class="logo"><img src="logo-one47.png" alt="ONE47"></div><h1>${title}</h1>${body}</main>`;
/** Opens a dialog and removes it again when it closes. */
export function dialog(body) { const d = document.createElement("dialog"); show(d, body); document.body.append(d); d.addEventListener("close", () => d.remove()); d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); }); d.showModal(); return d; }

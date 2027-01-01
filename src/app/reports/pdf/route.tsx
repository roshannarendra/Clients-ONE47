import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { Document, Font, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import { clients } from "@/lib/data";
import { fmtDate, slugify } from "@/lib/format";
import { report } from "@/lib/report";
import { session } from "@/lib/session";
import { PROJECT_STATUS, type Client } from "@/lib/types";

const font = (f: string) => path.join(process.cwd(), "assets/fonts", f);
Font.register({ family: "Satoshi", fonts: [{ src: font("satoshi-400.ttf") }, { src: font("satoshi-700.ttf"), fontWeight: 700 }] });
Font.register({ family: "Clash", src: font("clash-display-600.ttf") });
Font.registerHyphenationCallback((w) => [w]);
const c = { navy: "#000d4f", lime: "#e3ff3b", ink: "#0d0f1c", muted: "#5a5f85", line: "#dee0ed", blue: "#3a4efb" };
const s = StyleSheet.create({
  page: { fontFamily: "Satoshi", fontSize: 10.5, color: c.ink, paddingBottom: 56 }, head: { backgroundColor: c.navy, color: "#fff", padding: "34 40 30" }, h1: { fontFamily: "Clash", fontSize: 27, marginTop: 20 }, body: { padding: "26 40 0" }, h2: { fontFamily: "Clash", fontSize: 15, marginBottom: 12, marginTop: 24 },
  grid: { flexDirection: "row", flexWrap: "wrap" }, cell: { width: "33.33%", paddingRight: 12, marginBottom: 16 }, big: { fontFamily: "Clash", fontSize: 22 }, muted: { color: c.muted }, row: { flexDirection: "row", borderTop: `1 solid ${c.line}`, paddingVertical: 8, alignItems: "center" }, track: { height: 5, backgroundColor: c.line, borderRadius: 3 },
});
export async function GET(req: NextRequest) {
  const x = await session(); if (!x?.me || !x.agency) return new NextResponse("Not allowed", { status: 403 });
  const want = req.nextUrl.searchParams.get("client"); let client: Client | undefined; const all = await clients();
  if (x.me.role === "client") { client = all.find((k) => k.id === x.me!.client_id); if (!client?.can_see_reports || (want && want !== client.id)) return new NextResponse("Not allowed", { status: 403 }); }
  else if (want) { client = all.find((k) => k.id === want); if (!client) return new NextResponse("Client not found", { status: 404 }); }
  const r = await report(x.agency.timezone, client?.id); const t = r.total, m = r.milestones, max = Math.max(1, ...r.months.map((k) => k.completed)); const cn = new Map(all.map((k) => [k.id, k.company]));
  const cells: [string, string | number, string?][] = [["Task completion", `${t.progress}%`, `${t.completed} of ${t.total} tasks`], ["In progress", t.ongoing], ["Overdue", t.overdue], ["Awaiting approval", t.awaiting], ["Deliverables approved", r.files.approved, `${r.files.shared} ${r.files.shared === 1 ? "file" : "files"} shared`], ["Milestones on time", m.onTime, `${m.late} finished late, ${m.delayed} delayed`]];
  const buf = await renderToBuffer(
    <Document title={`${client?.company ?? x.agency.name} progress report`} author={x.agency.name} language="en"><Page size="A4" style={s.page}>
      <View style={s.head}><Text style={{ fontFamily: "Clash", fontSize: 13, color: c.lime }}>{x.agency.name}</Text><Text style={s.h1}>{client ? client.company : "All clients"}</Text><Text style={{ marginTop: 6, color: c.line }}>Progress report, {fmtDate(r.today, { day: "numeric", month: "long", year: "numeric" })}{x.agency.is_demo ? " (demo data)" : ""}</Text></View>
      <View style={s.body}>
        <View style={s.grid}>{cells.map(([k, v, h]) => <View key={k} style={s.cell}><Text style={s.muted}>{k}</Text><Text style={s.big}>{v}</Text>{h && <Text style={s.muted}>{h}</Text>}</View>)}</View>
        <View wrap={false}><Text style={s.h2}>Tasks completed by month</Text><View style={{ flexDirection: "row", alignItems: "flex-end", height: 110 }}>{r.months.map((k) => <View key={k.label} style={{ flex: 1, alignItems: "center" }}><Text>{k.completed}</Text><View style={{ width: 34, height: Math.max(1, (k.completed / max) * 70), backgroundColor: c.blue, borderTopLeftRadius: 4, borderTopRightRadius: 4, marginTop: 3 }} /><Text style={{ ...s.muted, marginTop: 5 }}>{k.label}</Text></View>)}</View></View>
        <Text style={s.h2} minPresenceAhead={60}>Projects</Text>
        {r.projects.length ? r.projects.map((p) => <View key={p.id} style={s.row} wrap={false}><View style={{ flex: 2.2, paddingRight: 12 }}><Text style={{ fontWeight: 700 }}>{p.name}</Text><Text style={s.muted}>{client ? PROJECT_STATUS[p.status] : `${cn.get(p.client_id)}, ${PROJECT_STATUS[p.status].toLowerCase()}`}</Text></View><View style={{ flex: 1.6 }}><View style={s.track}><View style={{ ...s.track, backgroundColor: c.blue, width: `${p.stat.progress}%` }} /></View></View><Text style={{ width: 46, textAlign: "right", fontWeight: 700 }}>{p.stat.progress}%</Text><Text style={{ width: 100, textAlign: "right", color: c.muted }}>{fmtDate(p.due_date)}</Text></View>) : <Text style={s.muted}>No projects yet.</Text>}
      </View>
      <Text fixed style={{ position: "absolute", bottom: 26, left: 40, right: 40, color: c.muted, fontSize: 9 }} render={({ pageNumber, totalPages }) => `${x.agency!.name}${x.agency!.website ? `, ${x.agency!.website.replace(/^https?:\/\//, "")}` : ""}    Page ${pageNumber} of ${totalPages}`} />
    </Page></Document>);
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${slugify(client?.company ?? x.agency.name) || "agency"}-report-${r.today}.pdf"`, "Cache-Control": "private, no-store" } });
}

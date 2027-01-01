import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { staffScope } from "@/lib/session";
import { mailReady } from "@/lib/mail";
import { openDemo, saveAgency } from "@/actions/work";
import { Badge, Card, PageHead } from "@/components/bits";
import { Act, ActionForm, Field, Pick } from "@/components/ui";
import { LogoUpload } from "@/components/upload";
export const metadata: Metadata = { title: "Settings" };
export default async function Page() {
  const { agency: a, can } = await staffScope(); if (!can.admin) redirect("/admin");
  return <><PageHead title="Settings" /><div className="grid items-start gap-5 xl:grid-cols-2"><Card title="Agency profile and branding"><ActionForm action={saveAgency} submit="Save agency"><Field label="Agency name" name="name" defaultValue={a.name} /><Field label="Website" name="website" type="url" defaultValue={a.website ?? ""} placeholder="https://one47.online" /><Field label="Support email" name="email" type="email" defaultValue={a.email ?? ""} hint="Clients see this in their portal." /><Pick label="Time zone" name="timezone" defaultValue={a.timezone} hint="Deadlines and overdue work follow this clock." options={[...new Set([a.timezone, ...Intl.supportedValuesOf("timeZone")])].map((t) => ({ value: t, label: t.replace(/_/g, " ") }))} /><LogoUpload defaultPath={a.logo_path} label="Agency logo" /><p className="text-sm text-muted">The logo sits on navy, so use a light version. Without one, the ONE47 logo is shown.</p></ActionForm></Card>
    <div className="grid gap-5"><Card title="Email" action={<Badge tone={mailReady() ? "green" : "grey"}>{mailReady() ? "Connected" : "Not set up"}</Badge>}><p className="text-muted">{mailReady() ? "Invites, updates and approval requests are also sent by email." : "Notifications work inside the portal now. To also send email, add your SMTP details to the hosting settings."}</p></Card>{!a.is_demo && <Card title="Demo workspace"><p className="mb-4 text-muted">Explore the portal with sample clients and projects. It is a separate workspace, so sample data never mixes with your real clients.</p><Act run={openDemo}>Open demo workspace</Act></Card>}</div></div></>;
}

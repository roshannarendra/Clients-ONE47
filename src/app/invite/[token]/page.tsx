import type { Metadata } from "next";
import Link from "next/link";
import { acceptInvite } from "@/actions/auth";
import { findInvite } from "@/lib/invite";
import { Gate } from "@/components/gate";
import { ActionForm, Field } from "@/components/ui";
export const metadata: Metadata = { title: "Join" };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params; const i = await findInvite(token);
  if (!i) return <Gate title="This link no longer works" sub="It may have expired, been replaced, or already been used. Ask your contact for a new one."><Link className="btn btn-main" href="/login">Go to sign in</Link></Gate>;
  return <Gate title={`Welcome, ${i.full_name.split(" ")[0]}`} logo={i.agency.logo_path} name={i.agency.name} sub={i.client ? `Choose a password to open the ${i.client.company} portal.` : `Choose a password to join ${i.agency.name}.`}><ActionForm action={acceptInvite} submit="Open my dashboard" hidden={{ token }}><div><p className="text-sm font-medium">Email</p><p className="text-muted">{i.email}</p></div><Field label="Password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters. If you already have an account here, enter that password." /></ActionForm></Gate>;
}

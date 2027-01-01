import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { setPassword } from "@/actions/auth";
import { session } from "@/lib/session";
import { Gate } from "@/components/gate";
import { ActionForm, Field } from "@/components/ui";
export const metadata: Metadata = { title: "New password" };
export default async function Page() { if (!(await session())) redirect("/forgot"); return <Gate title="Choose a new password"><ActionForm action={setPassword} submit="Save password"><Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." /></ActionForm></Gate>; }

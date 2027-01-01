import type { Metadata } from "next";
import Link from "next/link";
import { login } from "@/actions/auth";
import { one, type Search } from "@/lib/session";
import { Gate } from "@/components/gate";
import { ActionForm, Field } from "@/components/ui";
export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
  const next = one((await searchParams).next);
  return <Gate title="Sign in" sub="Use the email your account was set up with."><ActionForm action={login} submit="Sign in" hidden={{ next }}><Field label="Email" name="email" type="email" autoComplete="email" /><Field label="Password" name="password" type="password" autoComplete="current-password" /></ActionForm><p className="mt-6 text-muted"><Link className="link" href="/forgot">Forgot your password?</Link></p></Gate>;
}

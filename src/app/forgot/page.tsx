import type { Metadata } from "next";
import Link from "next/link";
import { forgot } from "@/actions/auth";
import { Gate } from "@/components/gate";
import { ActionForm, Field } from "@/components/ui";
export const metadata: Metadata = { title: "Reset password" };
export default function Page() { return <Gate title="Reset your password" sub="Enter your email and we will send a reset link."><ActionForm action={forgot} submit="Send reset link"><Field label="Email" name="email" type="email" autoComplete="email" /></ActionForm><p className="mt-6"><Link className="link" href="/login">Back to sign in</Link></p></Gate>; }

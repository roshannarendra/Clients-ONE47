"use server";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db, serviceDb } from "@/lib/supabase";
import { check, f, run, Stop } from "@/lib/action";
import { mailReady, sendMail } from "@/lib/mail";
import { staffScope } from "@/lib/session";
import { findInvite, hash } from "@/lib/invite";

const site = () => process.env.NEXT_PUBLIC_SITE_URL!.replace(/\/$/, "");

export async function setup(form: FormData) {
  return run(z.object({ code: f.text("your setup code"), agency: f.text("your agency name", 120), name: f.text("your name", 120), email: f.email, password: f.password, timezone: f.text("a time zone", 60) }), form, async (v) => {
    const want = process.env.SETUP_CODE;
    if (!want || !timingSafeEqual(Buffer.from(hash(v.code)), Buffer.from(hash(want)))) throw new Stop("That setup code is not right. It is the SETUP_CODE value from your hosting settings.");
    const s = serviceDb();
    const { count } = await s.from("agencies").select("id", { count: "exact", head: true }).eq("is_demo", false);
    if (count) throw new Stop("This portal is already set up. Sign in instead.");
    const { data, error } = await s.auth.admin.createUser({ email: v.email, password: v.password, email_confirm: true });
    if (error || !data.user) throw new Stop(error?.message ?? "The account could not be created.");
    const r = await s.rpc("bootstrap_agency", { p_user: data.user.id, p_email: v.email, p_name: v.name, p_agency: v.agency, p_timezone: v.timezone });
    if (r.error) { await s.auth.admin.deleteUser(data.user.id); check(r); }
    await (await db()).auth.signInWithPassword({ email: v.email, password: v.password });
    return { go: "/admin" };
  });
}

const safeNext = (n: string | null) => (n && /^\/(admin|portal)(\/|\?|$)/.test(n) && !n.includes("\\") ? n : "/");
export async function login(form: FormData) {
  return run(z.object({ email: f.email, password: z.string().min(1, "Enter your password."), next: f.opt(500) }), form, async (v) => {
    const { error } = await (await db()).auth.signInWithPassword({ email: v.email, password: v.password });
    if (error) throw new Stop(error.status === 429 ? "Too many attempts. Wait a few minutes and try again." : "That email and password do not match.");
    return { go: safeNext(v.next) };
  });
}
export async function logout() { await (await db()).auth.signOut(); return { ok: true, go: "/login" }; }

export async function forgot(form: FormData) {
  return run(z.object({ email: f.email }), form, async (v) => {
    await (await db()).auth.resetPasswordForEmail(v.email, { redirectTo: `${site()}/auth/callback?next=/reset` });
    return { message: "If that email has an account, a reset link is on its way." };
  });
}
export async function setPassword(form: FormData) {
  return run(z.object({ password: f.password }), form, async (v) => {
    const { error } = await (await db()).auth.updateUser({ password: v.password });
    if (error) throw new Stop(/different/.test(error.message) ? "Choose a password you have not used here before." : "That password could not be saved. Request a new reset link and try again.");
    return { message: "Password saved", go: "/" };
  });
}

/** Makes a fresh single-use link and cancels any earlier one. The link is never stored, only its fingerprint. */
export async function createInvite(profileId: string, email = false) {
  return run(z.object({ id: f.id }), { id: profileId }, async ({ id }) => {
    const { can, agency } = await staffScope();
    if (!can.admin) throw new Stop("Only an owner can create access links.");
    const s = await db();
    const { data: p } = await s.from("profiles").select("full_name,email,active").eq("id", id).maybeSingle();
    if (!p) throw new Stop("That person no longer exists.");
    if (!p.active) throw new Stop("Restore this person's access first, then create a link.");
    check(await s.from("invites").update({ revoked_at: new Date().toISOString() }).eq("profile_id", id).is("accepted_at", null).is("revoked_at", null));
    const token = randomBytes(32).toString("base64url");
    check(await s.from("invites").insert({ profile_id: id, token_hash: hash(token), expires_at: new Date(Date.now() + 14 * 864e5).toISOString() }));
    const url = `${site()}/invite/${token}`;
    let message = "New link ready. Any earlier unused link has stopped working.";
    if (email) {
      if (agency.is_demo) message = "Demo workspaces do not send email. Copy the link instead.";
      else if (!mailReady()) message = "Email is not set up yet. Copy the link instead.";
      else message = (await sendMail([p.email], `Your ${agency.name} portal is ready`, [`Hi ${p.full_name},`, `You have been invited to the ${agency.name} portal. Choose a password to get started. This link works once and expires in 14 days.`], { label: "Open the portal", url })) ? `Link emailed to ${p.email}` : "The email could not be sent. Copy the link instead.";
    }
    return { url, message };
  });
}

export async function acceptInvite(form: FormData) {
  return run(z.object({ token: f.text("the link", 200), password: f.password }), form, async (v) => {
    const inv = await findInvite(v.token);
    if (!inv) throw new Stop("This link has expired or has already been used. Ask for a new one.");
    const s = serviceDb(), me = await db();
    // Claim it first, so two people cannot use one link at the same moment.
    const claim = await s.from("invites").update({ accepted_at: new Date().toISOString() }).eq("id", inv.inviteId).is("accepted_at", null).is("revoked_at", null).select("id");
    if (!claim.data?.length) throw new Stop("This link has already been used. Ask for a new one.");
    const release = async (m: string): Promise<never> => { await s.from("invites").update({ accepted_at: null }).eq("id", inv.inviteId); throw new Stop(m); };
    const known = "You already have an account with this email. Enter that account's password to continue.";

    let userId = inv.user_id;
    let fresh = false;
    if (!userId) {
      const made = await s.auth.admin.createUser({ email: inv.email, password: v.password, email_confirm: true });
      if (made.data.user) { userId = made.data.user.id; fresh = true; }
      else if (made.error?.code !== "email_exists") await release("The account could not be created. Try again in a minute.");
    } else {
      // Someone whose access was reset. Only set their password here if this is their only workspace.
      const { count } = await s.from("profiles").select("id", { count: "exact", head: true }).eq("user_id", userId);
      if (count === 1) { const r = await s.auth.admin.updateUserById(userId, { password: v.password }); if (r.error && r.error.code !== "same_password") await release("That password could not be saved. Try a different one."); }
    }
    const inn = await me.auth.signInWithPassword({ email: inv.email, password: v.password });
    if (inn.error || !inn.data.user) await release(known);
    const uid = inn.data.user!.id;
    if (userId && uid !== userId) await release(known);
    if (!fresh) await s.from("profiles").update({ is_current: false }).eq("user_id", uid);
    const link = await s.from("profiles").update({ user_id: uid, is_current: true }).eq("id", inv.profileId).select("id");
    if (link.error) await release("This account could not be connected. Ask for a new link.");
    return { go: "/" };
  });
}

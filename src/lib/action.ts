import "server-only";
import { z } from "zod";
import { revalidatePath } from "next/cache";

export type Result = { ok: boolean; message?: string; errors?: Record<string, string>; url?: string; go?: string };
type DbError = { code?: string; message: string } | null;

export class Stop extends Error {}
/** Throws a readable message when the database refuses, or when nothing was changed. */
export function check(r: { error: DbError; data?: unknown }, missing = "That item no longer exists, or you do not have access to it.") {
  if (r.error) {
    console.error("db", r.error.code, r.error.message);
    if (["22023", "42501", "23514"].includes(r.error.code ?? "") && !/row-level|violates|permission denied/.test(r.error.message)) throw new Stop(r.error.message);
    if (r.error.code === "23505") throw new Stop("That already exists. Try a different name or email.");
    if (r.error.code === "42501") throw new Stop("You do not have permission to do that.");
    throw new Stop("That could not be saved. Check the details and try again.");
  }
  if (Array.isArray(r.data) && r.data.length === 0) throw new Stop(missing);
}
export async function run<T extends z.ZodType>(schema: T, form: FormData | Record<string, unknown>, work: (v: z.infer<T>) => Promise<Partial<Result> | void>): Promise<Result> {
  const raw = form instanceof FormData ? Object.fromEntries(form) : form;
  const p = schema.safeParse(raw);
  if (!p.success) {
    const errors: Record<string, string> = {};
    p.error.issues.forEach((i) => { errors[String(i.path[0] ?? "form")] ??= i.message; });
    return { ok: false, errors, message: errors.form ?? "Check the highlighted fields." };
  }
  try {
    const r = await work(p.data);
    revalidatePath("/", "layout");
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof Stop) return { ok: false, message: e.message };
    throw e;
  }
}
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
export const f = {
  id: z.uuid("Choose one from the list."),
  optId: z.preprocess(blank, z.uuid().nullish().transform((v) => v ?? null)),
  text: (label: string, max = 200) => z.string({ error: `Enter ${label}.` }).trim().min(1, `Enter ${label}.`).max(max, `Keep this under ${max} characters.`),
  opt: (max = 5000) => z.preprocess(blank, z.string().trim().max(max, `Keep this under ${max} characters.`).nullish().transform((v) => v ?? null)),
  email: z.string({ error: "Enter an email address." }).trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  url: z.preprocess(blank, z.url({ protocol: /^https?$/, error: "Enter a full link, starting with https://" }).nullish().transform((v) => v ?? null)),
  date: z.iso.date("Choose a date."),
  optDate: z.preprocess(blank, z.iso.date("Choose a date.").nullish().transform((v) => v ?? null)),
  password: z.string({ error: "Enter a password." }).min(10, "Use at least 10 characters.").max(72, "Use 72 characters or fewer."),
  flag: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
};

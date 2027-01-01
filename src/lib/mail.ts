import "server-only";
import nodemailer from "nodemailer";

export const mailReady = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Returns false when email is not set up or sending failed, so callers can say so. */
export async function sendMail(to: string[], subject: string, lines: string[], button?: { label: string; url: string }) {
  if (!mailReady() || !to.length) return false;
  const port = Number(process.env.SMTP_PORT || 465);
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#0d0f1c;line-height:1.6">${lines.map((l) => `<p>${esc(l)}</p>`).join("")}${button ? `<p style="margin:28px 0"><a href="${esc(button.url)}" style="background:#e3ff3b;color:#000d4f;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(button.label)}</a></p>` : ""}</div>`;
  try {
    const t = nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }, connectionTimeout: 8000 });
    await Promise.all(to.map((one) => t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: one, subject: subject.replace(/[\r\n]/g, " "), html, text: [...lines, button?.url ?? ""].join("\n\n") })));
    return true;
  } catch (e) { console.error("Email failed", e); return false; }
}

import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../config/env";

let transport: Transporter | null | undefined;

// null means email is not set up, and then nothing is sent
function getTransport() {
  if (transport !== undefined) return transport;

  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
    transport = null;
    return transport;
  }

  const port = Number(env.SMTP_PORT ?? 587);
  transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    // a slow mail server must never hold up an order
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 8000,
  });
  return transport;
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

type Mail = { to: string; subject: string; text: string; html: string };

export async function sendMail(mail: Mail) {
  const mailer = getTransport();
  if (!mailer) return false;

  await mailer.sendMail({ from: env.MAIL_FROM ?? env.SMTP_USER, ...mail });
  return true;
}

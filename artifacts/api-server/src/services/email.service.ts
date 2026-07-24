import crypto from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { templates, type RenderedEmail } from "./email-templates";

// Mailer with pluggable provider. Default in dev is "stub" — logs the render
// to console and returns a synthetic message id. Switch via EMAIL_PROVIDER:
//   - stub  → log only (default in dev)
//   - smtp  → Nodemailer SMTP transport (SMTP_HOST/PORT/USER/PASS/SECURE)
//   - log   → alias for stub
// Failures must NOT throw — caller is the approval transaction, which has
// already committed. Returns a result object the caller can record.

export type EmailKind =
  | "otp"
  | "registration_approved"
  | "registration_rejected"
  | "verification_approved"
  | "verification_rejected"
  | "verification_section_rejected"
  | "password_reset";

export interface SendArgs {
  to: string;
  kind: EmailKind;
  variables: Record<string, unknown>;
}

export interface SendResult {
  messageId: string;
  deliveredAt: string;
  provider: "stub" | "smtp";
  to: string;
  kind: EmailKind;
  ok: boolean;
  error?: string;
}

const PROVIDER = (
  process.env.EMAIL_PROVIDER ?? "stub"
).toLowerCase() as "stub" | "smtp" | "log";

const FROM_ADDRESS =
  process.env.EMAIL_FROM_ADDRESS ?? "no-reply@mts.gov.la";
const FROM_NAME = process.env.EMAIL_FROM_NAME ?? "MTS";

function render(kind: EmailKind, variables: Record<string, unknown>): RenderedEmail {
  const tpl = templates[kind];
  if (!tpl) {
    return {
      subject: `[${kind}]`,
      html: `<pre>${JSON.stringify(variables, null, 2)}</pre>`,
      text: JSON.stringify(variables),
    };
  }
  return tpl(variables);
}

function syntheticMessageId(): string {
  return `stub-${Date.now().toString(36)}-${crypto
    .randomBytes(4)
    .toString("hex")}`;
}

async function sendStub(
  args: SendArgs,
  rendered: RenderedEmail,
): Promise<SendResult> {
  const messageId = syntheticMessageId();
  console.log(
    `[email] STUB kind=${args.kind} to=${args.to} subject="${rendered.subject}" id=${messageId}`,
  );
  return {
    messageId,
    deliveredAt: new Date().toISOString(),
    provider: "stub",
    to: args.to,
    kind: args.kind,
    ok: true,
  };
}

// Lazy-init transporter so app startup doesn't fail when SMTP env is missing.
let transporter: Transporter | null = null;
function getTransporter(): Transporter {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === "true",
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });
  return transporter;
}

async function sendSmtp(
  args: SendArgs,
  rendered: RenderedEmail,
): Promise<SendResult> {
  try {
    const info = await getTransporter().sendMail({
      from: `"${FROM_NAME}" <${FROM_ADDRESS}>`,
      to: args.to,
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    });
    return {
      messageId: info.messageId ?? syntheticMessageId(),
      deliveredAt: new Date().toISOString(),
      provider: "smtp",
      to: args.to,
      kind: args.kind,
      ok: true,
    };
  } catch (err: any) {
    console.warn(
      `[email] SMTP send failed kind=${args.kind} to=${args.to}: ${err?.message ?? err}`,
    );
    return {
      messageId: syntheticMessageId(),
      deliveredAt: new Date().toISOString(),
      provider: "smtp",
      to: args.to,
      kind: args.kind,
      ok: false,
      error: err?.message ?? String(err),
    };
  }
}

export async function send(args: SendArgs): Promise<SendResult> {
  const rendered = render(args.kind, args.variables);
  if (PROVIDER === "smtp" && process.env.SMTP_HOST) {
    return sendSmtp(args, rendered);
  }
  return sendStub(args, rendered);
}

export const emailService = { send };

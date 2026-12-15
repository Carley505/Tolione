import { Resend } from "resend";

export interface EmailDeliveryResult {
  sent: boolean;
  reason?: string;
}

export interface LeadEmailPayload {
  leadId: string;
  contactName: string;
  organisationName: string;
  email: string;
  phone?: string;
  country: string;
  timezone?: string;
  organisationType: string;
  annualBudgetRange?: string;
  servicesInterested: string[];
  message: string;
}

export interface ContractorApplicationEmailPayload {
  applicationId: string;
  fullName: string;
  email: string;
  phone?: string;
  country: string;
  timezone?: string;
  primaryTrack: string;
  yearsExperience?: string;
  skills: string[];
  availability: string;
  portfolioUrl?: string;
  coverNote: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed.includes("re_your_api_key") ||
    trimmed.includes("owner@example.org")
  );
}

export function getResendConfig(): {
  client: Resend;
  from: string;
  notificationTo: string;
} | null {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM_EMAIL?.trim() || "Tolione GS <onboarding@resend.dev>";
  const notificationTo = process.env.LEADS_NOTIFICATION_EMAIL?.trim();

  if (isPlaceholder(apiKey) || isPlaceholder(notificationTo)) {
    return null;
  }

  return {
    client: new Resend(apiKey!),
    from,
    notificationTo: notificationTo!,
  };
}

export interface PortalInviteEmailPayload {
  recipientEmail: string;
  recipientName: string;
  roleLabel: "client portal" | "contractor workspace";
  organisationName?: string;
  inviteUrl: string;
}

export async function sendDiscoveryCallEmails(
  payload: LeadEmailPayload,
  resendOverride?: { client: Pick<Resend, "emails">; from: string; notificationTo: string } | null
): Promise<EmailDeliveryResult> {
  const config = resendOverride === undefined ? getResendConfig() : resendOverride;
  if (!config) {
    return { sent: false, reason: "resend_not_configured" };
  }

  const servicesLabel = payload.servicesInterested.join(", ");

  const internalText = [
    `New Discovery Call Request (${payload.leadId})`,
    `Organisation: ${payload.organisationName}`,
    `Contact: ${payload.contactName}`,
    `Email: ${payload.email}`,
    `Phone: ${payload.phone || "Not provided"}`,
    `Country: ${payload.country}`,
    `Time zone: ${payload.timezone || "Not provided"}`,
    `Organisation type: ${payload.organisationType}`,
    ...(payload.annualBudgetRange
      ? [`Annual budget range: ${payload.annualBudgetRange}`]
      : []),
    `Services of interest: ${servicesLabel}`,
    "",
    "Message:",
    payload.message,
  ].join("\n");

  const internalHtml = `
    <h2>New Discovery Call Request</h2>
    <p><strong>Reference:</strong> ${escapeHtml(payload.leadId)}</p>
    <ul>
      <li><strong>Organisation:</strong> ${escapeHtml(payload.organisationName)}</li>
      <li><strong>Contact:</strong> ${escapeHtml(payload.contactName)}</li>
      <li><strong>Email:</strong> ${escapeHtml(payload.email)}</li>
      <li><strong>Phone:</strong> ${escapeHtml(payload.phone || "Not provided")}</li>
      <li><strong>Country:</strong> ${escapeHtml(payload.country)}</li>
      <li><strong>Time zone:</strong> ${escapeHtml(payload.timezone || "Not provided")}</li>
      <li><strong>Type:</strong> ${escapeHtml(payload.organisationType)}</li>
      ${payload.annualBudgetRange ? `<li><strong>Annual budget range:</strong> ${escapeHtml(payload.annualBudgetRange)}</li>` : ""}
      <li><strong>Services:</strong> ${escapeHtml(servicesLabel)}</li>
    </ul>
    <p><strong>Message:</strong></p>
    <p>${escapeHtml(payload.message).replaceAll("\n", "<br />")}</p>
  `;

  const receiptText = [
    `Hello ${payload.contactName},`,
    "",
    "Thank you for contacting Tolione GS to request a discovery call.",
    `We have logged your enquiry for ${payload.organisationName} (Ref: ${payload.leadId}) and will follow up by email with available meeting times.`,
    "",
    "Warm regards,",
    "Tolione GS",
    "Innovate • Deliver • Grow",
  ].join("\n");

  try {
    const internalResponse = await config.client.emails.send({
      from: config.from,
      to: config.notificationTo,
      replyTo: payload.email,
      subject: `Discovery Call Request: ${payload.organisationName}`,
      text: internalText,
      html: internalHtml,
    });

    if (internalResponse.error) {
      return { sent: false, reason: internalResponse.error.message };
    }

    await config.client.emails.send({
      from: config.from,
      to: payload.email,
      subject: "We received your discovery call request — Tolione GS",
      text: receiptText,
    });

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "unknown_email_error",
    };
  }
}

export async function sendContractorApplicationEmails(
  payload: ContractorApplicationEmailPayload,
  resendOverride?: { client: Pick<Resend, "emails">; from: string; notificationTo: string } | null
): Promise<EmailDeliveryResult> {
  const config = resendOverride === undefined ? getResendConfig() : resendOverride;
  if (!config) {
    return { sent: false, reason: "resend_not_configured" };
  }

  const skillsLabel = payload.skills.length > 0 ? payload.skills.join(", ") : "None listed";

  const internalText = [
    `New Contractor Application (${payload.applicationId})`,
    `Applicant: ${payload.fullName}`,
    `Email: ${payload.email}`,
    `Phone: ${payload.phone || "Not provided"}`,
    `Country: ${payload.country}`,
    `Time zone: ${payload.timezone || "Not provided"}`,
    `Primary track: ${payload.primaryTrack}`,
    `Experience: ${payload.yearsExperience || "Not provided"}`,
    `Availability: ${payload.availability}`,
    `Skills: ${skillsLabel}`,
    `Portfolio / LinkedIn: ${payload.portfolioUrl || "Not provided"}`,
    "",
    "Cover note:",
    payload.coverNote,
  ].join("\n");

  const receiptText = [
    `Hello ${payload.fullName},`,
    "",
    "Thank you for applying to work with Tolione GS.",
    `We have received your application (Ref: ${payload.applicationId}) and will review it against upcoming client and training cohort needs.`,
    "",
    "Warm regards,",
    "Tolione GS",
    "Innovate • Deliver • Grow",
  ].join("\n");

  try {
    const internalResponse = await config.client.emails.send({
      from: config.from,
      to: config.notificationTo,
      replyTo: payload.email,
      subject: `Contractor Application: ${payload.fullName} (${payload.primaryTrack})`,
      text: internalText,
    });

    if (internalResponse.error) {
      return { sent: false, reason: internalResponse.error.message };
    }

    await config.client.emails.send({
      from: config.from,
      to: payload.email,
      subject: "We received your application — Tolione GS",
      text: receiptText,
    });

    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "unknown_email_error",
    };
  }
}

/**
 * Sends invite links only — never sensitive internal notes, rates, or credentials (Brief §7.10).
 */
export interface PortalNotificationEmailPayload {
  recipientEmail: string;
  recipientName: string;
  title: string;
  targetUrl: string;
}

/**
 * Sends workflow reminder links only — never internal comments, file titles, or client data (Brief §7.10).
 */
export async function sendPortalNotificationEmail(
  payload: PortalNotificationEmailPayload,
  resendOverride?: { client: Pick<Resend, "emails">; from: string } | null
): Promise<EmailDeliveryResult> {
  const config =
    resendOverride === undefined
      ? (() => {
          const apiKey = process.env.RESEND_API_KEY?.trim();
          const from =
            process.env.RESEND_FROM_EMAIL?.trim() || "Tolione GS <onboarding@resend.dev>";
          if (isPlaceholder(apiKey)) return null;
          return { client: new Resend(apiKey!), from };
        })()
      : resendOverride;

  if (!config) {
    return { sent: false, reason: "resend_not_configured" };
  }

  const text = [
    `Hello ${payload.recipientName},`,
    "",
    payload.title,
    "Sign in to the Tolione GS Portal to review this update:",
    payload.targetUrl,
    "",
    "For privacy, confidential task details and documents stay inside the portal.",
    "",
    "Tolione GS",
  ].join("\n");

  const html = `
    <p>Hello ${escapeHtml(payload.recipientName)},</p>
    <p>${escapeHtml(payload.title)}</p>
    <p><a href="${escapeHtml(payload.targetUrl)}">Open in Tolione GS Portal</a></p>
    <p style="font-size:12px;color:#475569;">For privacy, full work item details and files remain inside the secure portal.</p>
  `;

  try {
    const response = await config.client.emails.send({
      from: config.from,
      to: payload.recipientEmail,
      subject: "Tolione GS Portal notification",
      text,
      html,
    });

    if (response.error) {
      return { sent: false, reason: response.error.message };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "unknown_email_error",
    };
  }
}

export async function sendPortalInviteEmail(
  payload: PortalInviteEmailPayload,
  resendOverride?: { client: Pick<Resend, "emails">; from: string } | null
): Promise<EmailDeliveryResult> {
  const config =
    resendOverride === undefined
      ? (() => {
          const apiKey = process.env.RESEND_API_KEY?.trim();
          const from =
            process.env.RESEND_FROM_EMAIL?.trim() || "Tolione GS <onboarding@resend.dev>";
          if (isPlaceholder(apiKey)) return null;
          return { client: new Resend(apiKey!), from };
        })()
      : resendOverride;

  if (!config) {
    return { sent: false, reason: "resend_not_configured" };
  }

  const contextLine = payload.organisationName
    ? `You have been invited to the Tolione GS ${payload.roleLabel} for ${payload.organisationName}.`
    : `You have been invited to the Tolione GS ${payload.roleLabel}.`;

  const text = [
    `Hello ${payload.recipientName},`,
    "",
    contextLine,
    "Activate your portal access and set your password using the secure single-use link below:",
    "",
    payload.inviteUrl,
    "",
    "This invite link is personal to your email address. Do not forward it.",
    "",
    "Tolione GS",
    "Innovate • Deliver • Grow",
  ].join("\n");

  const html = `
    <p>Hello ${escapeHtml(payload.recipientName)},</p>
    <p>${escapeHtml(contextLine)}</p>
    <p>Activate your portal access and set your password using this single-use link:</p>
    <p><a href="${escapeHtml(payload.inviteUrl)}">Activate Tolione GS Portal Access</a></p>
    <p style="font-size:12px;color:#475569;">If you were not expecting this invitation, you can ignore this message.</p>
  `;

  try {
    const response = await config.client.emails.send({
      from: config.from,
      to: payload.recipientEmail,
      subject: "Your invitation to the Tolione GS Portal",
      text,
      html,
    });

    if (response.error) {
      return { sent: false, reason: response.error.message };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "unknown_email_error",
    };
  }
}

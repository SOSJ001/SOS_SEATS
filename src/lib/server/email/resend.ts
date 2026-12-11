/**
 * Transactional email through the Resend REST API (server only).
 * Env: RESEND_API_KEY, RESEND_FROM (e.g. "SOS SEATS <no-reply@yourdomain>").
 */
import { env } from "$env/dynamic/private";

const RESEND_URL = "https://api.resend.com/emails";

async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  const key = env.RESEND_API_KEY;
  const from = env.RESEND_FROM;
  if (!key || !from) {
    console.error("Resend is not configured (RESEND_API_KEY / RESEND_FROM)");
    return false;
  }

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });
    if (!res.ok) {
      console.error("Resend send failed:", res.status, await res.text().catch(() => ""));
      return false;
    }
    return true;
  } catch (err) {
    console.error("Resend send failed:", err instanceof Error ? err.message : err);
    return false;
  }
}

export function sendPasswordResetEmail(to: string, link: string): Promise<boolean> {
  const text = [
    "We received a request to reset your SOS SEATS password.",
    "",
    `Reset it here (valid for 30 minutes): ${link}`,
    "",
    "If you did not ask for this, you can ignore this email. Your password stays the same.",
  ].join("\n");

  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#12041c">
  <h1 style="font-size:20px;margin:0 0 12px">Reset your password</h1>
  <p style="font-size:14px;line-height:1.5;margin:0 0 20px;color:#4b4453">
    We received a request to reset your SOS SEATS password. This link is valid for 30 minutes.
  </p>
  <a href="${link}" style="display:inline-block;background:#f97316;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 20px;border-radius:10px">
    Reset password
  </a>
  <p style="font-size:12px;line-height:1.5;margin:20px 0 0;color:#7a7383">
    If you did not ask for this, you can ignore this email. Your password stays the same.
  </p>
</div>`.trim();

  return sendEmail({ to, subject: "Reset your SOS SEATS password", html, text });
}

export function sendPasswordChangedEmail(to: string): Promise<boolean> {
  const text = [
    "Your SOS SEATS password was just changed.",
    "",
    "If this was you, no action is needed.",
    "If this was not you, reset your password again and contact support right away.",
  ].join("\n");

  const html = `
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#12041c">
  <h1 style="font-size:20px;margin:0 0 12px">Your password was changed</h1>
  <p style="font-size:14px;line-height:1.5;margin:0 0 12px;color:#4b4453">
    The password for your SOS SEATS account was just changed.
  </p>
  <p style="font-size:14px;line-height:1.5;margin:0;color:#4b4453">
    If this was not you, reset your password again and contact support right away.
  </p>
</div>`.trim();

  return sendEmail({ to, subject: "Your SOS SEATS password was changed", html, text });
}

/**
 * Cloudflare Worker - Cron Scheduler for Email Checker
 *
 * Runs every 5 minutes via cron trigger. Checks if current HKT matches
 * any scheduled send times, and if so, triggers the email send.
 *
 * Deployed as a separate Worker with a Service Binding to Pages or
 * direct D1 + Gmail API access.
 */

import { decrypt } from "./lib-crypto.js";

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(handleScheduled(env));
  },

  // Also allow manual trigger via HTTP
  async fetch(request, env) {
    if (request.method === "POST") {
      await handleScheduled(env);
      return new Response(JSON.stringify({ ok: true, message: "Cron executed" }), {
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ status: "Cron worker running" }), {
      headers: { "Content-Type": "application/json" },
    });
  },
};

async function handleScheduled(env) {
  // Get schedule settings
  const enabledRow = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'schedule_enabled'").first();
  if (enabledRow && enabledRow.value === "0") return;

  const timesRow = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'schedule_times'").first();
  const tzRow = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'schedule_timezone'").first();

  const times = timesRow ? JSON.parse(timesRow.value) : [{ hour: 9, minute: 0 }, { hour: 13, minute: 0 }];
  const tz = tzRow ? tzRow.value : "Asia/Hong_Kong";

  // Get current time in configured timezone
  const now = new Date();
  const localStr = now.toLocaleString("en-US", { timeZone: tz, hour12: false });
  const localDate = new Date(localStr);
  const currentHour = localDate.getHours();
  const currentMinute = localDate.getMinutes();

  // Check if current time matches any scheduled time (within 5-minute window)
  const shouldSend = times.some(t =>
    t.hour === currentHour && currentMinute >= t.minute && currentMinute < t.minute + 5
  );

  if (!shouldSend) return;

  // Get active accounts
  const { results: accounts } = await env.DB.prepare(
    "SELECT * FROM sender_accounts WHERE status = 'active' AND daily_enabled = 1"
  ).all();

  if (accounts.length === 0) return;

  const dateString = getHKTimeString(tz);

  for (const account of accounts) {
    const runId = crypto.randomUUID();

    // Get enabled recipients
    const { results: mappings } = await env.DB.prepare(
      `SELECT r.email, r.id as recipient_id
       FROM account_recipients ar
       JOIN recipients r ON r.id = ar.recipient_id
       WHERE ar.account_id = ? AND ar.enabled = 1 AND r.is_active = 1`
    ).bind(account.id).all();

    if (mappings.length === 0) continue;

    // Create run
    await env.DB.prepare(
      "INSERT INTO send_runs (id, account_id, trigger_source, status, total_recipients, created_at) VALUES (?, ?, 'cron', 'running', ?, ?)"
    ).bind(runId, account.id, mappings.length, new Date().toISOString()).run();

    let sentCount = 0;
    let failedCount = 0;

    // Get access token
    let accessToken;
    try {
      accessToken = await getAccessToken(account.refresh_token_enc, env);
    } catch (e) {
      await env.DB.prepare(
        "UPDATE sender_accounts SET status = 'needs_reauth', updated_at = ? WHERE id = ?"
      ).bind(new Date().toISOString(), account.id).run();
      await env.DB.prepare(
        "UPDATE send_runs SET status = 'failed', error_message = ?, finished_at = ? WHERE id = ?"
      ).bind(e.message, new Date().toISOString(), runId).run();
      continue;
    }

    const subject = `Daily_Email_Testing-${account.display_name} ${dateString}`;

    for (const recipient of mappings) {
      const attemptId = crypto.randomUUID();
      try {
        const htmlBody = buildEmailHTML({
          accountName: account.display_name,
          accountEmail: account.email,
          recipientEmail: recipient.email,
          dateString,
        });
        const gmailId = await sendEmailHTML(accessToken, account.email, account.display_name, recipient.email, subject, htmlBody);
        sentCount++;
        await env.DB.prepare(
          "INSERT INTO send_attempts (id, run_id, account_id, recipient_email, status, gmail_message_id, created_at) VALUES (?, ?, ?, ?, 'sent', ?, ?)"
        ).bind(attemptId, runId, account.id, recipient.email, gmailId, new Date().toISOString()).run();
      } catch (e) {
        failedCount++;
        await env.DB.prepare(
          "INSERT INTO send_attempts (id, run_id, account_id, recipient_email, status, error_message, created_at) VALUES (?, ?, ?, ?, 'failed', ?, ?)"
        ).bind(attemptId, runId, account.id, recipient.email, e.message, new Date().toISOString()).run();
      }
    }

    const status = failedCount === 0 ? "completed" : sentCount === 0 ? "failed" : "partial";
    await env.DB.prepare(
      "UPDATE send_runs SET status = ?, sent_count = ?, failed_count = ?, finished_at = ? WHERE id = ?"
    ).bind(status, sentCount, failedCount, new Date().toISOString(), runId).run();
  }
}

// -- Inline helpers (Workers can't import from Pages Functions) --

function getHKTimeString(tz) {
  return new Date().toLocaleString("en-GB", {
    timeZone: tz || "Asia/Hong_Kong",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).replace(",", "");
}

async function getAccessToken(refreshTokenEnc, env) {
  const refreshToken = await decrypt(refreshTokenEnc, env.ENCRYPTION_KEY);
  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!resp.ok) throw new Error(`Token refresh failed (${resp.status}): ${await resp.text()}`);
  return (await resp.json()).access_token;
}

async function sendEmailHTML(accessToken, from, fromName, to, subject, htmlBody) {
  const rawEmail = [
    `From: ${fromName} <${from}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/html; charset="UTF-8"`,
    ``,
    htmlBody,
  ].join("\r\n");
  const base64 = btoa(unescape(encodeURIComponent(rawEmail)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const resp = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: base64 }),
  });
  if (!resp.ok) throw new Error(`Gmail send failed (${resp.status}): ${await resp.text()}`);
  return (await resp.json()).id;
}

function buildEmailHTML({ accountName, accountEmail, recipientEmail, dateString }) {
  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background-color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#0f172a;">
<tr><td align="center" style="padding:24px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
<tr><td style="background:linear-gradient(135deg,#1e3a5f 0%,#2d1b69 100%);border-radius:12px 12px 0 0;padding:32px 40px;text-align:center;">
<div style="font-size:28px;margin-bottom:12px;">&#9993;</div>
<h1 style="margin:0;color:#f8fafc;font-size:22px;font-weight:700;">Tech IT Easy</h1>
<p style="margin:4px 0 0;color:#94a3b8;font-size:13px;text-transform:uppercase;letter-spacing:1.5px;">Email Delivery Test</p>
</td></tr>
<tr><td style="background-color:#1e293b;padding:24px 40px 0;" align="center">
<span style="display:inline-block;background-color:#14532d;color:#4ade80;padding:6px 16px;border-radius:20px;font-size:13px;font-weight:600;">&#10003; DELIVERED SUCCESSFULLY</span>
</td></tr>
<tr><td style="background-color:#1e293b;padding:24px 40px;">
<p style="margin:0 0 20px;color:#e2e8f0;font-size:15px;line-height:1.6;">
Automated daily email delivery test confirming that <strong style="color:#60a5fa;">${accountEmail}</strong> can successfully send emails.</p>
<table role="presentation" width="100%" style="background-color:#0f172a;border-radius:8px;border:1px solid #334155;">
<tr><td style="padding:20px;">
<table role="presentation" width="100%">
<tr><td style="padding:8px 0;border-bottom:1px solid #1e293b;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Sender</span><br><span style="color:#f1f5f9;font-size:14px;font-weight:500;">${accountName} (${accountEmail})</span></td></tr>
<tr><td style="padding:8px 0;border-bottom:1px solid #1e293b;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">To</span><br><span style="color:#f1f5f9;font-size:14px;font-weight:500;">${recipientEmail}</span></td></tr>
<tr><td style="padding:8px 0;border-bottom:1px solid #1e293b;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Timestamp (GMT+8)</span><br><span style="color:#f1f5f9;font-size:14px;font-weight:500;">${dateString}</span></td></tr>
<tr><td style="padding:8px 0;"><span style="color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:1px;">Timezone</span><br><span style="color:#f1f5f9;font-size:14px;font-weight:500;">Asia/Hong_Kong (GMT+8)</span></td></tr>
</table></td></tr></table>
</td></tr>
<tr><td style="background-color:#1e293b;padding:20px 40px 28px;border-radius:0 0 12px 12px;border-top:1px solid #334155;" align="center">
<p style="margin:0;color:#475569;font-size:12px;">Automated test from <strong style="color:#64748b;">Tech IT Easy Email Checker</strong></p>
<p style="margin:4px 0 0;color:#334155;font-size:11px;">Cloudflare Pages &bull; Gmail API &bull; D1</p>
</td></tr>
</table></td></tr></table></body></html>`;
}

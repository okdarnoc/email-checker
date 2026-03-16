/**
 * POST /api/send - Manually trigger email sending
 * Body: { account_id?: string } — omit to send from all active accounts
 */
import { isAuthenticated, unauthorizedResponse } from "../lib/auth.js";
import { getAccessToken, sendEmail, sendEmailHTML, getHKTimeString } from "../lib/gmail.js";
import { buildEmailHTML } from "../lib/email-template.js";

export async function onRequestPost(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  let body = {};
  try { body = await context.request.json(); } catch {}

  const dateString = getHKTimeString();

  // Get accounts to send from
  let accounts;
  if (body.account_id) {
    const acc = await env.DB.prepare(
      "SELECT * FROM sender_accounts WHERE id = ? AND status = 'active'"
    ).bind(body.account_id).first();
    accounts = acc ? [acc] : [];
  } else {
    const res = await env.DB.prepare(
      "SELECT * FROM sender_accounts WHERE status = 'active' AND daily_enabled = 1"
    ).all();
    accounts = res.results;
  }

  if (accounts.length === 0) {
    return new Response(JSON.stringify({ error: "No active accounts to send from" }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  const allResults = {};

  for (const account of accounts) {
    const runId = crypto.randomUUID();

    // Get enabled recipients for this account
    const { results: mappings } = await env.DB.prepare(
      `SELECT r.email, r.name, r.id as recipient_id
       FROM account_recipients ar
       JOIN recipients r ON r.id = ar.recipient_id
       WHERE ar.account_id = ? AND ar.enabled = 1 AND r.is_active = 1`
    ).bind(account.id).all();

    // Create send run
    await env.DB.prepare(
      "INSERT INTO send_runs (id, account_id, trigger_source, status, total_recipients, created_at) VALUES (?, ?, 'manual', 'running', ?, ?)"
    ).bind(runId, account.id, mappings.length, new Date().toISOString()).run();

    let sentCount = 0;
    let failedCount = 0;
    const results = [];

    // Get access token
    let accessToken;
    try {
      accessToken = await getAccessToken(account.refresh_token_enc, env);
    } catch (e) {
      // Mark account as needing reauth
      await env.DB.prepare(
        "UPDATE sender_accounts SET status = 'needs_reauth', updated_at = ? WHERE id = ?"
      ).bind(new Date().toISOString(), account.id).run();

      await env.DB.prepare(
        "UPDATE send_runs SET status = 'failed', error_message = ?, finished_at = ? WHERE id = ?"
      ).bind(e.message, new Date().toISOString(), runId).run();

      allResults[account.email] = { status: "error", message: `Auth failed: ${e.message}`, results: [] };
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
        const gmailId = await sendEmailHTML(
          accessToken, account.email, account.display_name,
          recipient.email, subject, htmlBody
        );

        sentCount++;
        results.push({ email: recipient.email, status: "sent", gmail_id: gmailId });

        await env.DB.prepare(
          "INSERT INTO send_attempts (id, run_id, account_id, recipient_email, status, gmail_message_id, created_at) VALUES (?, ?, ?, ?, 'sent', ?, ?)"
        ).bind(attemptId, runId, account.id, recipient.email, gmailId, new Date().toISOString()).run();

      } catch (e) {
        failedCount++;
        results.push({ email: recipient.email, status: "failed", error: e.message });

        await env.DB.prepare(
          "INSERT INTO send_attempts (id, run_id, account_id, recipient_email, status, error_message, created_at) VALUES (?, ?, ?, ?, 'failed', ?, ?)"
        ).bind(attemptId, runId, account.id, recipient.email, e.message, new Date().toISOString()).run();
      }
    }

    // Update run
    const runStatus = failedCount === 0 ? "completed" : (sentCount === 0 ? "failed" : "partial");
    await env.DB.prepare(
      "UPDATE send_runs SET status = ?, sent_count = ?, failed_count = ?, finished_at = ? WHERE id = ?"
    ).bind(runStatus, sentCount, failedCount, new Date().toISOString(), runId).run();

    allResults[account.email] = {
      status: runStatus,
      message: `Sent ${sentCount}/${mappings.length} emails from ${account.display_name}`,
      results,
    };
  }

  return new Response(JSON.stringify({ results: allResults, timestamp: dateString }), {
    headers: { "Content-Type": "application/json" },
  });
}

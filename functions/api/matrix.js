/**
 * /api/matrix - Get or update the account-recipient checkbox matrix
 *
 * GET  → returns { accounts: [...], recipients: [...], matrix: { accountId: { recipientId: bool } } }
 * PUT  → expects { matrix: { accountId: { recipientId: bool } } }
 */
import { isAuthenticated, unauthorizedResponse } from "../lib/auth.js";

export async function onRequestGet(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const [accounts, recipients, mappings] = await Promise.all([
    env.DB.prepare("SELECT id, email, display_name, daily_enabled FROM sender_accounts ORDER BY created_at").all(),
    env.DB.prepare("SELECT id, email, name, is_active FROM recipients ORDER BY created_at").all(),
    env.DB.prepare("SELECT account_id, recipient_id, enabled FROM account_recipients").all(),
  ]);

  const matrix = {};
  for (const acc of accounts.results) {
    matrix[acc.id] = {};
    for (const r of recipients.results) {
      matrix[acc.id][r.id] = false;
    }
  }
  for (const m of mappings.results) {
    if (matrix[m.account_id]) {
      matrix[m.account_id][m.recipient_id] = m.enabled === 1;
    }
  }

  return new Response(JSON.stringify({
    accounts: accounts.results,
    recipients: recipients.results,
    matrix,
  }), { headers: { "Content-Type": "application/json" } });
}

export async function onRequestPut(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const body = await context.request.json();
  const matrixData = body.matrix;

  if (!matrixData) {
    return new Response(JSON.stringify({ error: "matrix field required" }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  for (const [accountId, recipients] of Object.entries(matrixData)) {
    for (const [recipientId, enabled] of Object.entries(recipients)) {
      await env.DB.prepare(
        `INSERT INTO account_recipients (account_id, recipient_id, enabled)
         VALUES (?, ?, ?)
         ON CONFLICT(account_id, recipient_id) DO UPDATE SET enabled = ?`
      ).bind(accountId, recipientId, enabled ? 1 : 0, enabled ? 1 : 0).run();
    }
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
}

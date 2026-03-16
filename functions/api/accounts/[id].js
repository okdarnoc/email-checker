/**
 * /api/accounts/:id - Get, update, or delete a sender account
 */
import { isAuthenticated, unauthorizedResponse } from "../../lib/auth.js";

export async function onRequestGet(context) {
  const { env, params } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const row = await env.DB.prepare(
    "SELECT id, email, display_name, status, daily_enabled, created_at, updated_at FROM sender_accounts WHERE id = ?"
  ).bind(params.id).first();

  if (!row) {
    return new Response(JSON.stringify({ error: "Not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify(row), {
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestPatch(context) {
  const { env, params } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const body = await context.request.json();
  const updates = [];
  const values = [];

  if (body.display_name !== undefined) {
    updates.push("display_name = ?");
    values.push(body.display_name);
  }
  if (body.daily_enabled !== undefined) {
    updates.push("daily_enabled = ?");
    values.push(body.daily_enabled ? 1 : 0);
  }

  if (updates.length === 0) {
    return new Response(JSON.stringify({ error: "Nothing to update" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  updates.push("updated_at = ?");
  values.push(new Date().toISOString());
  values.push(params.id);

  await env.DB.prepare(
    `UPDATE sender_accounts SET ${updates.join(", ")} WHERE id = ?`
  ).bind(...values).run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestDelete(context) {
  const { env, params } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  // Delete account-recipient mappings first
  await env.DB.prepare(
    "DELETE FROM account_recipients WHERE account_id = ?"
  ).bind(params.id).run();

  await env.DB.prepare(
    "DELETE FROM sender_accounts WHERE id = ?"
  ).bind(params.id).run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
}

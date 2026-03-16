/**
 * /api/recipients - List or create recipients
 */
import { isAuthenticated, unauthorizedResponse } from "../lib/auth.js";

export async function onRequestGet(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const { results } = await env.DB.prepare(
    "SELECT id, email, name, is_active, created_at FROM recipients ORDER BY created_at"
  ).all();

  return new Response(JSON.stringify(results), {
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestPost(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const body = await context.request.json();

  if (!body.email) {
    return new Response(JSON.stringify({ error: "Email is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  try {
    await env.DB.prepare(
      "INSERT INTO recipients (id, email, name, is_active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)"
    ).bind(id, body.email, body.name || null, now, now).run();

    // Auto-assign to all active sender accounts
    const { results: accounts } = await env.DB.prepare(
      "SELECT id FROM sender_accounts WHERE status = 'active'"
    ).all();

    for (const acc of accounts) {
      await env.DB.prepare(
        "INSERT OR IGNORE INTO account_recipients (account_id, recipient_id, enabled) VALUES (?, ?, 1)"
      ).bind(acc.id, id).run();
    }

    return new Response(JSON.stringify({ id, email: body.email }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    if (e.message.includes("UNIQUE")) {
      return new Response(JSON.stringify({ error: "Recipient already exists" }), {
        status: 409,
        headers: { "Content-Type": "application/json" },
      });
    }
    throw e;
  }
}

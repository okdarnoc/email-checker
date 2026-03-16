/**
 * /api/accounts - List sender accounts
 */
import { isAuthenticated, unauthorizedResponse } from "../lib/auth.js";

export async function onRequestGet(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const { results } = await env.DB.prepare(
    "SELECT id, email, display_name, status, daily_enabled, created_at, updated_at FROM sender_accounts ORDER BY created_at"
  ).all();

  return new Response(JSON.stringify(results), {
    headers: { "Content-Type": "application/json" },
  });
}

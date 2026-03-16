/**
 * GET /api/runs - Get send history
 */
import { isAuthenticated, unauthorizedResponse } from "../lib/auth.js";

export async function onRequestGet(context) {
  const { env, request } = context;
  if (!isAuthenticated(request, env)) return unauthorizedResponse();

  const url = new URL(request.url);
  const limit = parseInt(url.searchParams.get("limit") || "50", 10);

  const { results: runs } = await env.DB.prepare(
    `SELECT sr.*, sa.email as account_email, sa.display_name
     FROM send_runs sr
     JOIN sender_accounts sa ON sa.id = sr.account_id
     ORDER BY sr.created_at DESC
     LIMIT ?`
  ).bind(limit).all();

  // Get attempts for the most recent runs
  const runIds = runs.map(r => r.id).slice(0, 20);
  let attempts = [];
  if (runIds.length > 0) {
    const placeholders = runIds.map(() => "?").join(",");
    const res = await env.DB.prepare(
      `SELECT * FROM send_attempts WHERE run_id IN (${placeholders}) ORDER BY created_at`
    ).bind(...runIds).all();
    attempts = res.results;
  }

  return new Response(JSON.stringify({ runs, attempts }), {
    headers: { "Content-Type": "application/json" },
  });
}

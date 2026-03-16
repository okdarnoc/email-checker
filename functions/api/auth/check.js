/**
 * GET /api/auth/check - Check if user is authenticated
 */
import { isAuthenticated } from "../../lib/auth.js";

export async function onRequestGet(context) {
  const ok = isAuthenticated(context.request, context.env);
  return new Response(JSON.stringify({ authenticated: ok }), {
    status: ok ? 200 : 401,
    headers: { "Content-Type": "application/json" },
  });
}

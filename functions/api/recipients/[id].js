/**
 * /api/recipients/:id - Update or delete a recipient
 */
import { isAuthenticated, unauthorizedResponse } from "../../lib/auth.js";

export async function onRequestPatch(context) {
  const { env, params } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const body = await context.request.json();
  const updates = [];
  const values = [];

  if (body.email !== undefined) { updates.push("email = ?"); values.push(body.email); }
  if (body.name !== undefined) { updates.push("name = ?"); values.push(body.name); }
  if (body.is_active !== undefined) { updates.push("is_active = ?"); values.push(body.is_active ? 1 : 0); }

  if (updates.length === 0) {
    return new Response(JSON.stringify({ error: "Nothing to update" }), {
      status: 400, headers: { "Content-Type": "application/json" },
    });
  }

  updates.push("updated_at = ?");
  values.push(new Date().toISOString());
  values.push(params.id);

  await env.DB.prepare(
    `UPDATE recipients SET ${updates.join(", ")} WHERE id = ?`
  ).bind(...values).run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
}

export async function onRequestDelete(context) {
  const { env, params } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  await env.DB.prepare("DELETE FROM account_recipients WHERE recipient_id = ?").bind(params.id).run();
  await env.DB.prepare("DELETE FROM recipients WHERE id = ?").bind(params.id).run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
}

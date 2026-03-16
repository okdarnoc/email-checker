/**
 * /api/schedule - Get or update cron schedule settings
 *
 * Settings stored in app_settings:
 *   schedule_enabled  - "1" or "0"
 *   schedule_times    - JSON array of { hour, minute } in HKT, e.g. [{"hour":9,"minute":0},{"hour":13,"minute":0}]
 *   schedule_timezone - e.g. "Asia/Hong_Kong"
 */
import { isAuthenticated, unauthorizedResponse } from "../lib/auth.js";

const DEFAULTS = {
  schedule_enabled: "1",
  schedule_times: JSON.stringify([
    { hour: 9, minute: 0 },
    { hour: 13, minute: 0 },
  ]),
  schedule_timezone: "Asia/Hong_Kong",
};

async function getSetting(db, key) {
  const row = await db.prepare("SELECT value FROM app_settings WHERE key = ?").bind(key).first();
  return row ? row.value : DEFAULTS[key] || null;
}

export async function onRequestGet(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const [enabled, times, timezone] = await Promise.all([
    getSetting(env.DB, "schedule_enabled"),
    getSetting(env.DB, "schedule_times"),
    getSetting(env.DB, "schedule_timezone"),
  ]);

  return new Response(JSON.stringify({
    enabled: enabled === "1",
    times: JSON.parse(times),
    timezone,
  }), { headers: { "Content-Type": "application/json" } });
}

export async function onRequestPut(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const body = await context.request.json();
  const now = new Date().toISOString();

  if (body.enabled !== undefined) {
    await env.DB.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES ('schedule_enabled', ?, ?) ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?"
    ).bind(body.enabled ? "1" : "0", now, body.enabled ? "1" : "0", now).run();
  }

  if (body.times !== undefined) {
    const val = JSON.stringify(body.times);
    await env.DB.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES ('schedule_times', ?, ?) ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?"
    ).bind(val, now, val, now).run();
  }

  if (body.timezone !== undefined) {
    await env.DB.prepare(
      "INSERT INTO app_settings (key, value, updated_at) VALUES ('schedule_timezone', ?, ?) ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?"
    ).bind(body.timezone, now, body.timezone, now).run();
  }

  return new Response(JSON.stringify({ ok: true }), {
    headers: { "Content-Type": "application/json" },
  });
}

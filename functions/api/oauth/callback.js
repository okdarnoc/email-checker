/**
 * GET /api/oauth/callback - Handle Google OAuth callback
 */
import { encrypt } from "../../lib/crypto.js";

export async function onRequestGet(context) {
  const { env, request } = context;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    return new Response(errorPage(`OAuth error: ${error}`), {
      status: 400,
      headers: { "Content-Type": "text/html" },
    });
  }

  if (!code || !state) {
    return new Response(errorPage("Missing code or state parameter"), {
      status: 400,
      headers: { "Content-Type": "text/html" },
    });
  }

  // Validate state
  const stateRow = await env.DB.prepare(
    "SELECT * FROM oauth_states WHERE state = ? AND expires_at > datetime('now')"
  ).bind(state).first();

  if (!stateRow) {
    return new Response(errorPage("Invalid or expired OAuth state"), {
      status: 400,
      headers: { "Content-Type": "text/html" },
    });
  }

  // Delete used state
  await env.DB.prepare("DELETE FROM oauth_states WHERE state = ?").bind(state).run();

  // Exchange code for tokens
  const redirectUri = `${env.APP_URL}/api/oauth/callback`;
  const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      code: code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });

  if (!tokenResp.ok) {
    const err = await tokenResp.text();
    return new Response(errorPage(`Token exchange failed: ${err}`), {
      status: 500,
      headers: { "Content-Type": "text/html" },
    });
  }

  const tokens = await tokenResp.json();

  if (!tokens.refresh_token) {
    return new Response(
      errorPage("No refresh token received. Try revoking app access in Google Account settings and reconnecting."),
      { status: 400, headers: { "Content-Type": "text/html" } }
    );
  }

  // Get user info from id_token or userinfo endpoint
  const userinfoResp = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  const userinfo = await userinfoResp.json();
  const email = userinfo.email;

  if (!email) {
    return new Response(errorPage("Could not retrieve email from Google"), {
      status: 500,
      headers: { "Content-Type": "text/html" },
    });
  }

  // Encrypt refresh token
  const refreshTokenEnc = await encrypt(tokens.refresh_token, env.ENCRYPTION_KEY);

  // Upsert sender account
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const displayName = email.split("@")[0];

  const existing = await env.DB.prepare(
    "SELECT id FROM sender_accounts WHERE email = ?"
  ).bind(email).first();

  let accountId;
  if (existing) {
    accountId = existing.id;
    await env.DB.prepare(
      "UPDATE sender_accounts SET refresh_token_enc = ?, status = 'active', updated_at = ? WHERE email = ?"
    ).bind(refreshTokenEnc, now, email).run();
  } else {
    accountId = id;
    await env.DB.prepare(
      "INSERT INTO sender_accounts (id, email, display_name, refresh_token_enc, status, created_at, updated_at) VALUES (?, ?, ?, ?, 'active', ?, ?)"
    ).bind(id, email, displayName, refreshTokenEnc, now, now).run();
  }

  // Auto-assign all active recipients to this account
  const recipients = await env.DB.prepare(
    "SELECT id FROM recipients WHERE is_active = 1"
  ).all();
  for (const r of recipients.results) {
    await env.DB.prepare(
      "INSERT OR IGNORE INTO account_recipients (account_id, recipient_id, enabled) VALUES (?, ?, 1)"
    ).bind(accountId, r.id).run();
  }

  // Redirect back to admin dashboard
  return new Response(successPage(email), {
    status: 200,
    headers: { "Content-Type": "text/html" },
  });
}

function errorPage(message) {
  return `<!DOCTYPE html><html><head><title>OAuth Error</title>
  <style>body{font-family:system-ui;background:#0f172a;color:#f87171;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;}
  .box{background:#1e293b;padding:2rem;border-radius:12px;border:1px solid #7f1d1d;max-width:500px;text-align:center;}
  a{color:#60a5fa;}</style></head>
  <body><div class="box"><h2>Connection Failed</h2><p>${message}</p><p><a href="/">Back to Dashboard</a></p></div></body></html>`;
}

function successPage(email) {
  return `<!DOCTYPE html><html><head><title>Connected</title>
  <style>body{font-family:system-ui;background:#0f172a;color:#4ade80;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;}
  .box{background:#1e293b;padding:2rem;border-radius:12px;border:1px solid #166534;max-width:500px;text-align:center;}
  a{color:#60a5fa;}</style></head>
  <body><div class="box"><h2>Gmail Connected</h2><p>${email} has been linked successfully.</p><p><a href="/#accounts">Back to Dashboard</a></p></div></body></html>`;
}

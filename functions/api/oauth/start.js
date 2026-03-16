/**
 * GET /api/oauth/start - Redirect to Google OAuth consent screen
 */
import { isAuthenticated, unauthorizedResponse } from "../../lib/auth.js";

export async function onRequestGet(context) {
  const { env } = context;
  if (!isAuthenticated(context.request, env)) return unauthorizedResponse();

  const state = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  await env.DB.prepare(
    "INSERT INTO oauth_states (state, expires_at) VALUES (?, ?)"
  ).bind(state, expiresAt).run();

  const redirectUri = `${env.APP_URL}/api/oauth/callback`;
  const scopes = [
    "https://www.googleapis.com/auth/gmail.send",
    "openid",
    "email",
  ].join(" ");

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: scopes,
    access_type: "offline",
    prompt: "consent",
    state: state,
  });

  return Response.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
    302
  );
}

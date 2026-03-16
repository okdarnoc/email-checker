/**
 * Gmail API helpers for sending email via OAuth2.
 */

import { decrypt } from "./crypto.js";

/**
 * Exchange a refresh token for a fresh access token.
 */
export async function getAccessToken(refreshTokenEnc, env) {
  const refreshToken = await decrypt(refreshTokenEnc, env.ENCRYPTION_KEY);

  const resp = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Token refresh failed (${resp.status}): ${err}`);
  }

  const data = await resp.json();
  return data.access_token;
}

/**
 * Build an RFC 2822 email and send via Gmail API.
 */
export async function sendEmail(accessToken, from, fromName, to, subject, body) {
  const boundary = "boundary_" + crypto.randomUUID().replace(/-/g, "");
  const rawEmail = [
    `From: ${fromName} <${from}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset="UTF-8"`,
    ``,
    body,
  ].join("\r\n");

  // Base64url encode
  const base64 = btoa(unescape(encodeURIComponent(rawEmail)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const resp = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: base64 }),
    }
  );

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Gmail send failed (${resp.status}): ${err}`);
  }

  const data = await resp.json();
  return data.id; // Gmail message ID
}

/**
 * Send an HTML email via Gmail API.
 */
export async function sendEmailHTML(accessToken, from, fromName, to, subject, htmlBody) {
  const rawEmail = [
    `From: ${fromName} <${from}>`,
    `To: ${to}`,
    `Subject: ${subject}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/html; charset="UTF-8"`,
    ``,
    htmlBody,
  ].join("\r\n");

  const base64 = btoa(unescape(encodeURIComponent(rawEmail)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const resp = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: base64 }),
    }
  );

  if (!resp.ok) {
    const err = await resp.text();
    throw new Error(`Gmail send failed (${resp.status}): ${err}`);
  }

  return (await resp.json()).id;
}

/**
 * Get the HK timestamp string.
 */
export function getHKTimeString() {
  const now = new Date();
  return now.toLocaleString("en-GB", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).replace(",", "");
}

/**
 * POST /api/auth/logout
 */
export async function onRequestPost() {
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": "admin_token=; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=0",
    },
  });
}

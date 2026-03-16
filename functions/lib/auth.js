/**
 * Simple admin authentication helper.
 * Checks for admin password in cookie or Authorization header.
 */

export function isAuthenticated(request, env) {
  // Check Authorization header
  const authHeader = request.headers.get("Authorization");
  if (authHeader) {
    const token = authHeader.replace("Bearer ", "");
    if (token === env.ADMIN_PASSWORD) return true;
  }

  // Check cookie
  const cookie = request.headers.get("Cookie") || "";
  const match = cookie.match(/admin_token=([^;]+)/);
  if (match && match[1] === env.ADMIN_PASSWORD) return true;

  return false;
}

export function unauthorizedResponse() {
  return new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { "Content-Type": "application/json" },
  });
}

import { createRemoteJWKSet, jwtVerify } from "jose";
const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const session = "__Host-muek-id",
  challenge = "__Host-muek-nonce";
const cookie = (name, value, seconds) =>
  name +
  "=" +
  value +
  "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" +
  seconds;
function reply(data, status = 200, cookies = []) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  for (const value of cookies) headers.append("Set-Cookie", value);
  return Response.json(data, { status, headers });
}
export async function auth(request, env, keys = googleKeys) {
  const url = new URL(request.url),
    path = url.pathname,
    id = env.GOOGLE_CLIENT_ID;
  const read = (name) =>
    (request.headers.get("Cookie") || "")
      .split(/; */)
      .find((x) => x.startsWith(name + "="))
      ?.slice(name.length + 1);
  const post = request.method === "POST";
  if (
    post &&
    (request.headers.get("Origin") !== url.origin ||
      request.headers.get("Content-Type") !== "application/json")
  )
    return reply({}, 403);
  if (post && path === "/api/auth/logout")
    return reply({}, 200, [cookie(session, "", 0), cookie(challenge, "", 0)]);
  if (!id || !/^[\w-]+\.apps\.googleusercontent\.com$/.test(id))
    return reply({ configured: false }, 503);
  const verify = async (token) =>
    (
      await jwtVerify(token, keys, {
        algorithms: ["RS256"],
        audience: id,
        issuer: ["https://accounts.google.com", "accounts.google.com"],
        requiredClaims: ["exp", "iat", "sub", "email"],
      })
    ).payload;
  const profile = (p) => {
    if (
      !p.sub ||
      typeof p.email !== "string" ||
      p.email_verified !== true ||
      p.aud !== id ||
      (p.azp && p.azp !== id)
    )
      throw new Error("Invalid Google identity");
    return { email: p.email, name: typeof p.name === "string" ? p.name : "" };
  };
  if (path === "/api/auth/session" && request.method === "GET") {
    const token = read(session);
    if (token)
      try {
        return reply({ user: profile(await verify(token)) });
      } catch {
        return reply({ user: null }, 401);
      }
    return reply({ user: null });
  }
  if (post && path === "/api/auth/start") {
    const nonce = crypto.randomUUID();
    return reply({ clientId: id, nonce }, 200, [cookie(challenge, nonce, 300)]);
  }
  if (post && path === "/api/auth/google") {
    const nonce = read(challenge);
    if (!nonce) return reply({}, 403);
    try {
      const { credential } = await request.json();
      if (typeof credential !== "string" || credential.length > 3800)
        return reply({}, 400);
      const p = await verify(credential);
      if (p.nonce !== nonce) return reply({}, 403);
      return reply({ user: profile(p) }, 200, [
        cookie(challenge, "", 0),
        cookie(
          session,
          credential,
          Math.min(3600, p.exp - Math.floor(Date.now() / 1000)),
        ),
      ]);
    } catch {
      return reply({}, 401);
    }
  }
  return reply({}, 404);
}
export default {
  fetch(request, env) {
    return auth(request, env);
  },
};

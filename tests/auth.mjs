import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT } from "jose";
import { auth } from "../worker/auth.mjs";
test("Google sign-in, isolation checks and logout", async () => {
  const origin = "https://example.org",
    env = { GOOGLE_CLIENT_ID: "test.apps.googleusercontent.com" };
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const call = (
    path,
    cookie = "",
    credential = "",
    source = origin,
    config = env,
  ) =>
    auth(
      new Request(origin + "/api/auth/" + path, {
        method: path === "session" ? "GET" : "POST",
        headers: {
          Origin: source,
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: path === "session" ? undefined : JSON.stringify({ credential }),
      }),
      config,
      publicKey,
    );
  assert.equal((await call("start", "", "", origin, {})).status, 503);
  assert.equal((await call("start", "", "", "https://other.org")).status, 403);
  const start = await call("start"),
    { nonce } = await start.json(),
    challenge = start.headers.get("set-cookie").split(";")[0];
  const sign = (overrides = {}) =>
    new SignJWT({
      nonce,
      email: "test@example.org",
      email_verified: true,
      aud: env.GOOGLE_CLIENT_ID,
      iss: "https://accounts.google.com",
      sub: "123",
      exp: Math.floor(Date.now() / 1000) + 900,
      ...overrides,
    })
      .setProtectedHeader({ alg: "RS256" })
      .setIssuedAt()
      .sign(privateKey);
  for (const bad of [
    { nonce: "bad" },
    { aud: "other" },
    { iss: "wrong" },
    { exp: 1 },
    { email_verified: false },
  ])
    assert.ok((await call("google", challenge, await sign(bad))).status >= 400);
  assert.equal((await call("google", challenge, "invalid")).status, 401);
  const login = await call("google", challenge, await sign());
  assert.equal(login.status, 200);
  const c = login.headers
    .getSetCookie()
    .find((x) => x.startsWith("__Host-muek-id="));
  assert.match(c, /Secure; HttpOnly; SameSite=Lax/);
  assert.equal(
    (await (await call("session", c.split(";")[0])).json()).user.email,
    "test@example.org",
  );
  assert.match((await call("logout")).headers.get("set-cookie"), /Max-Age=0/);
  assert.equal((await (await call("session")).json()).user, null);
});

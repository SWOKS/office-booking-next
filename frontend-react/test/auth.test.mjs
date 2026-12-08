import assert from "node:assert/strict";
import { test } from "node:test";
import { createAuthClient } from "../src/auth.ts";

const user = {
  id: 1,
  username: "test-user",
  email: "test-user@example.test",
  role: "user",
  created_at: "2026-01-01T00:00:00.000Z",
};
const access = (accessToken) => Response.json({ ...user, accessToken });
const expired = () => Response.json({ error: "Срок токена истёк", code: "ACCESS_TOKEN_EXPIRED" }, { status: 401 });
const login = { username: user.username, password: "example-pass" };

test("staggered expired requests reuse one refresh and retry with the renewed token once", async () => {
  const lagging = Promise.withResolvers();
  let refreshes = 0;
  const attempts = new Map();

  const auth = createAuthClient(async (path, init) => {
    if (path === "/api/auth/login") return access("old");
    if (path === "/api/auth/refresh") {
      refreshes++;
      return access("new");
    }
    const token = init.headers.get("Authorization");
    attempts.set(path, [...(attempts.get(path) || []), token]);
    if (token === "Bearer new") return Response.json(path);
    if (path === "/lagging") await lagging.promise;
    return expired();
  });

  await auth.login(login);
  const second = auth.authorized("/lagging");
  assert.equal(await auth.authorized("/first"), "/first");
  lagging.resolve();
  assert.equal(await second, "/lagging");
  assert.equal(refreshes, 1);
  assert.deepEqual(attempts.get("/first"), ["Bearer old", "Bearer new"]);
  assert.deepEqual(attempts.get("/lagging"), ["Bearer old", "Bearer new"]);
});

test("a second expired response is returned to the caller without another refresh", async () => {
  let refreshes = 0;
  let protectedRequests = 0;

  const auth = createAuthClient(async (path) => {
    if (path === "/api/auth/login") return access("old");
    if (path === "/api/auth/refresh") {
      refreshes++;
      return access("new");
    }
    protectedRequests++;
    return expired();
  });

  await auth.login(login);
  await assert.rejects(auth.authorized("/api/bookings"), { status: 401, code: "ACCESS_TOKEN_EXPIRED" });
  assert.equal(protectedRequests, 2);
  assert.equal(refreshes, 1);
});

test("logout discards an in-flight refresh and suppresses its retry", async () => {
  const refreshing = Promise.withResolvers();
  const renewal = Promise.withResolvers();
  let protectedRequests = 0;

  const auth = createAuthClient(async (path) => {
    if (path === "/api/auth/login") return access("old");
    if (path === "/api/auth/refresh") {
      refreshing.resolve();
      return renewal.promise;
    }
    if (path === "/api/auth/logout") return new Response(null, { status: 204 });
    protectedRequests++;
    return expired();
  });

  await auth.login(login);
  const booking = auth.authorized("/api/bookings");
  await refreshing.promise;
  await auth.logout();
  renewal.resolve(access("new"));
  await assert.rejects(booking, { status: 401 });
  assert.deepEqual(auth.getSnapshot(), { status: "guest" });
  assert.equal(protectedRequests, 1);
});

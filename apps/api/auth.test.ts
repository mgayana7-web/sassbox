import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { MongoClient, ObjectId } from "mongodb";
import { registerSchema } from "@sassbox/shared";
import { createApp } from "./app.js";

const account = { username: "Player_1", email: "Player@Example.com", password: "testing password 42" };

test("registration normalizes identifiers and validates credentials", () => {
  assert.deepEqual(registerSchema.parse(account), {
    ...account, username: "player_1", email: "player@example.com",
  });
  for (const invalid of [{ password: "short" }, { username: "!" }, { email: "bad" }]) {
    assert.equal(registerSchema.safeParse({ ...account, ...invalid }).success, false);
  }
});

const uri = process.env.TEST_MONGODB_URI;
test("auth with MongoDB", { skip: uri ? false : "set TEST_MONGODB_URI" }, async t => {
  const client = new MongoClient(uri!);
  const db = client.db("auth_test_" + new ObjectId());
  const server = createApp(db).listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    try { await db.dropDatabase(); } finally { await client.close(); }
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/auth/`;
  const origin = new URL(process.env.CLIENT_ORIGIN || "http://localhost:5173").origin;
  function post(route: string, body = {}, cookie = "") {
    return fetch(base + route, {
      method: "POST", headers: { origin, cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  const me = (token: string) => fetch(base + "me", { headers: { authorization: "Bearer " + token } });
  function cookie(response: Response) {
    const header = response.headers.get("set-cookie")!;
    assert.match(header, /HttpOnly/i);
    if (process.env.NODE_ENV === "production") {
      assert.match(header, /; Secure/i);
      assert.match(header, /SameSite=None/i);
    } else {
      assert.match(header, /SameSite=Lax/i);
    }
    return header.split(";")[0];
  }

  const registered = await post("register", account);
  assert.equal(registered.status, 201);
  assert.equal(registered.headers.get("access-control-allow-origin"), origin);
  assert.equal(registered.headers.get("access-control-allow-credentials"), "true");
  const session = await registered.json();
  assert.deepEqual(Object.keys(session).sort(), ["accessToken", "user"]);
  const { user, accessToken } = session;
  assert.deepEqual(user, { id: user.id, username: "player_1", email: "player@example.com" });
  assert.deepEqual(await (await me(accessToken)).json(), { user });
  const stored = await db.collection("users").findOne({ email: user.email });
  assert.match(stored?.passwordHash, /^\$argon2id\$/);

  await t.test("rejects either duplicate identifier", async () => {
    assert.equal((await post("register", { ...account, email: user.email, username: "other" })).status, 409);
    assert.equal((await post("register", { ...account, username: "  PLAYER_1 ", email: "a@b.co" })).status, 409);
    const race = await Promise.all(["MovieFan", "moviefan"].map((username, i) =>
      post("register", { ...account, username, email: "movie" + i + "@example.org" })));
    assert.deepEqual(race.map(r => r.status).sort(), [201, 409]);
  });

  await t.test("login, single-use rotation and logout", async () => {
    const login = { email: account.email, password: account.password };
    assert.equal((await post("login", { ...login, password: "wrong password" })).status, 401);
    const response = await post("login", login);
    assert.equal(response.status, 200);
    const first = cookie(response);
    const blocked = await fetch(base + "refresh", {
      method: "POST", headers: { origin: "https://other.invalid", cookie: first },
    });
    assert.equal(blocked.status, 403);
    const results = await Promise.all([post("refresh", {}, first), post("refresh", {}, first)]);
    assert.deepEqual(results.map(r => r.status).sort(), [200, 401]);
    const rotated = results.find(r => r.ok)!;
    const second = cookie(rotated);
    assert.notEqual(first, second);
    const next = await rotated.json();
    assert.deepEqual(Object.keys(next).sort(), ["accessToken", "user"]);
    assert.deepEqual(next.user, user);
    assert.deepEqual(await (await me(next.accessToken)).json(), { user });
    assert.equal((await post("logout", {}, second)).status, 204);
    assert.equal((await post("refresh", {}, second)).status, 401);
    assert.equal((await me(next.accessToken)).status, 401);
  });

  await t.test("limits repeated login attempts", async () => {
    for (let i = 0; i < 11; i++) {
      const response = await post("login");
      if (response.status === 429) return;
      assert.equal(response.status, 400);
    }
    assert.fail("Expected HTTP 429");
  });
});

test("email confirmation precedes signup, expires and is single use", {skip: !uri}, async t => {
  const client = new MongoClient(uri!);
  const db = client.db("email_test_" + new ObjectId());
  const env = {...process.env};
  const network = globalThis.fetch;
  let code = "";
  Object.assign(process.env, {
    NODE_ENV:"production", EMAIL_VERIFICATION:"false", CLIENT_ORIGIN:"https://play.example.org",
    RESEND_API_KEY:"test", EMAIL_FROM:"test@example.org",
    JWT_ACCESS_SECRET:"a".repeat(40), JWT_REFRESH_SECRET:"b".repeat(40)
  });
  globalThis.fetch = async (endpoint, init) => {
    assert.equal(String(endpoint), "https://api.resend.com/emails");
    code = JSON.parse(String(init?.body)).text.match(/\d{6}/)[0];
    return Response.json({id:"test"});
  };
  const server = createApp(db).listen(0, "127.0.0.1");
  globalThis.fetch = network;
  process.env = env;
  t.after(async () => {
    server.close();
    try { await db.dropDatabase(); } finally { await client.close(); }
  });
  await once(server,"listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const post = (extra = {}) => fetch("http://127.0.0.1:" + address.port + "/auth/register", {
    method:"POST",headers:{"Content-Type":"application/json",origin:"https://play.example.org"},body:JSON.stringify({...account,...extra})
  });
  const pending = await post();
  assert.equal(pending.status,202);
  assert.deepEqual(await pending.json(),{verificationRequired:true});
  assert.equal(pending.headers.get("set-cookie"),null);
  assert.equal(await db.collection("users").countDocuments(),0);
  assert.equal((await post()).status,429);
  assert.equal((await post({code:code==="000000"?"111111":"000000"})).status,422);
  await db.collection("emailChallenges").updateMany({},{$set:{ expiresAt:new Date(0),resendAt:new Date(0) }});
  assert.equal((await post({code})).status,422);
  assert.equal((await post()).status,202);
  const confirmed = await post({code});
  assert.equal(confirmed.status,201);
  assert.match(confirmed.headers.get("set-cookie")!, /HttpOnly; Secure; SameSite=None/i);
  assert.equal(confirmed.headers.get("cache-control"),"no-store");
  assert.equal(await db.collection("emailChallenges").countDocuments(),0);
  assert.equal((await post({code})).status,409);
});

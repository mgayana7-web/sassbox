import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { MongoClient, ObjectId } from "mongodb";
import { io, type Socket } from "socket.io-client";
import { dmSchema, type ClientToServerEvents, type ServerToClientEvents } from "@sassbox/shared";
import { createApp } from "./app.js";

const uri = process.env.TEST_MONGODB_URI;
type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
type Actor = { id: string; token: string; cookie: string };

test("social with MongoDB", { skip: uri ? false : "set TEST_MONGODB_URI", timeout: 25000 }, async t => {
  const client = new MongoClient(uri!);
  const db = client.db("social_test_" + new ObjectId());
  const app = createApp(db);
  const server = createServer(app);
  app.io.attach(server);
  server.listen(0, "127.0.0.1");
  const clients: Client[] = [];
  t.after(async () => {
    clients.forEach(s => s.disconnect());
    await app.io.close();
    try {
      for (let i = 0; i < 50 && await db.collection("presence").countDocuments(); i++) await sleep(20);
      await db.dropDatabase();
    } finally { await client.close(); }
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port;
  const origin = new URL(process.env.CLIENT_ORIGIN || "http://localhost:5173").origin;
  async function register(username: string): Promise<Actor> {
    const response = await fetch(url + "/auth/register", {
      method: "POST", headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify({ username, email: username + "@example.org", password: "long test password" }),
    });
    assert.equal(response.status, 201);
    const { user, accessToken } = await response.json();
    return { id: user.id, token: accessToken, cookie: response.headers.get("set-cookie")!.split(";")[0] };
  }
  const [a, b, c] = await Promise.all(["alice", "bobby", "carol"].map(register));
  async function api(actor: Actor, path: string, status: number, body?: object) {
    const response = await fetch(url + "/api/social/" + path, {
      method: body ? "POST" : "GET",
      headers: { authorization: "Bearer " + actor.token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status, path);
    if (response.ok && status !== 204) return response.json();
  }
  const change = (actor: Actor, action: string, peer: Actor, status = 204) =>
    api(actor, action, status, { userId: peer.id });
  async function connect(token: string, header = false, reject = false) {
    const socket: Client = io(url, {
      transports: ["websocket"], reconnection: false, forceNew: true, autoConnect: false,
      ...(header ? { extraHeaders: { Authorization: "Bearer " + token } } : { auth: { token } }),
    });
    clients.push(socket);
    const outcome = new Promise<string>(resolve => {
      socket.once("connect", () => resolve("connected"));
      socket.once("connect_error", error => resolve(error.message));
    });
    socket.connect();
    assert.equal(await outcome, reject ? "Unauthorized" : "connected");
    return socket;
  }

  await t.test("rejects invalid credentials", async () => {
    await connect("invalid", false, true);
    await api({ ...a, token: "invalid" }, "friends", 401);
  });
  const alice = await connect(a.token);
  let bob = await connect(b.token, true);
  const carol = await connect(c.token);
  const leaks: unknown[] = [];
  carol.onAny((...args) => leaks.push(args));

  await t.test("only the recipient may accept or decline", async () => {
    await change(a, "request", a, 400);
    await api(a, "dm/" + a.id, 400, { text: "self" });
    await api(a, "request", 204, { username: "Bobby" });
    assert.deepEqual((await api(b, "contacts", 200)).contacts, [{ userId: a.id, username: "alice", kind: "received" }]);
    assert.deepEqual((await api(c, "contacts", 200)).contacts, []);
    await change(b, "request", a, 409);
    await change(a, "accept", b, 403);
    await change(a, "decline", b, 403);
    await api(a, "dm/" + b.id, 403, { text: "pending" });
    await change(b, "decline", a);
    await change(b, "request", a);
    await change(a, "accept", b);
    await change(b, "remove", a);
    await api(a, "dm/" + b.id, 403);
    await change(a, "request", b);
    await change(b, "accept", a);
  });

  await t.test("clients cannot set server-owned duel presence", async () => {
    // @ts-expect-error The legacy client event must also be ignored at runtime.
    alice.emit("presence:update", { inDuel: true });
    assert.deepEqual((await api(b, "friends", 200)).friends, [
      { userId: a.id, username: "alice", online: true, inDuel: false },
    ]);
  });

  await t.test("only the last tab going away marks a friend offline", async () => {
    function nextPresence() {
      return new Promise<boolean>(resolve => alice.once("presence:update", state => {
        assert.equal(state.userId, b.id);
        resolve(state.online);
      }));
    }
    const joined = nextPresence();
    const tab = await connect(b.token);
    assert.equal(await joined, true);
    const stillHere = nextPresence();
    tab.disconnect();
    assert.equal(await stillHere, true);
    const offline = nextPresence();
    bob.disconnect();
    assert.equal(await offline, false);
    const online = nextPresence();
    bob = await connect(b.token);
    assert.equal(await online, true);
  });

  await t.test("socket and REST share a bidirectional paged conversation", async () => {
    for (const input of [{ recipientId: a.id, text: "self" }, { recipientId: b.id, text: " " }]) {
      assert.deepEqual(await alice.timeout(3000).emitWithAck("dm:send", input), { ok: false, status: 400 });
    }
    const received = new Promise(resolve => bob.once("dm:receive", resolve));
    const result = await alice.timeout(3000).emitWithAck("dm:send", { recipientId: b.id, text: "first" });
    assert.ok(result.ok);
    assert.deepEqual(result.message, dmSchema.parse(result.message));
    assert.deepEqual(await received, result.message);
    const second = await api(b, "dm/" + a.id, 201, { text: "second" });
    const third = await api(a, "dm/" + b.id, 201, { text: "third" });
    const page = await api(a, "dm/" + b.id + "?limit=2", 200);
    assert.deepEqual(page.messages, [dmSchema.parse(third), dmSchema.parse(second)]);
    const last = await api(b, "dm/" + a.id + "?cursor=" + page.nextCursor, 200);
    assert.deepEqual(last, { messages: [result.message], nextCursor: null });
    await api(b, "dm/" + a.id + "?cursor=bad", 400);
    await api(b, "dm/" + a.id, 400, { text: " ", senderId: a.id });
  });

  await t.test("blocks stop both transports and survive unilateral unblock", async () => {
    await change(a, "block", b);
    bob.onAny((...args) => leaks.push(args));
    await api(a, "dm/" + b.id, 403);
    await api(b, "dm/" + a.id, 403, { text: "blocked" });
    for (const [socket, peer] of [[alice, b], [bob, a]] as const) {
      assert.deepEqual(await socket.timeout(3000).emitWithAck("dm:send", { recipientId: peer.id, text: "blocked" }),
        { ok: false, status: 403 });
    }
    assert.deepEqual((await api(a, "friends", 200)).friends, []);
    assert.deepEqual((await api(a, "contacts", 200)).contacts, [{ userId: b.id, username: "bobby", kind: "blocked" }]);
    assert.deepEqual((await api(b, "contacts", 200)).contacts, []);
    await change(b, "unblock", a, 403);
    await change(b, "block", a);
    await change(a, "unblock", b);
    await change(a, "request", b, 403);
    await change(b, "unblock", a);
    await api(a, "dm/" + b.id, 403);
    await change(a, "request", b);
    assert.deepEqual(leaks, []);
  });

  await t.test("logout disconnects the session and prevents reconnection", async () => {
    const gone = new Promise(resolve => alice.once("disconnect", resolve));
    const response = await fetch(url + "/auth/logout", { method: "POST", headers: { origin, cookie: a.cookie } });
    assert.equal(response.status, 204);
    await gone;
    await connect(a.token, false, true);
  });
});

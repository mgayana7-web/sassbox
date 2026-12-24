import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient, ObjectId } from "mongodb";
import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents, ServerToClientEvents, DuelAck, DuelState, DuelResult,
} from "@sassbox/shared";
import { createApp } from "./app.js";
import { duelStore } from "./duel-store.js";
import { pointsFor } from "./duel.js";
import { fallback } from "./offline.js";
import { offline } from "./trivia-store.js";

test("only correct answers earn points, scaled by remaining server time", () => {
  assert.equal(pointsFor(false, 100, 100), 0);
  assert.equal(pointsFor(true, 100, 100), 150);
  assert.equal(pointsFor(true, 51, 100), 125);
  assert.equal(pointsFor(true, 1, 100), 100);
});

const uri = process.env.TEST_MONGODB_URI;
type Client = Socket<ServerToClientEvents, ClientToServerEvents>;
const success = (ack: DuelAck) => {
  assert.ok(ack.ok, JSON.stringify(ack));
  return ack.duelId;
};

test("authoritative duels", { skip: uri ? false : "set TEST_MONGODB_URI", timeout: 30000 }, async t => {
  // Exercise the real offline bank without contacting either provider.
  delete process.env.GEMINI_API_KEY;
  const client = new MongoClient(uri!);
  const db = client.db("duel_test_" + new ObjectId());
  const matches = db.collection<{ _id: string; ratings: number[]; previousRatings: number[] }>("matches");
  const app = createApp(db, { roundMs: 1200, graceMs: 750, lobbyMs: 10000 });
  const server = createServer(app);
  app.io.attach(server);
  server.listen(0, "127.0.0.1");
  const clients: Client[] = [];
  t.after(async () => {
    clients.forEach(socket => socket.disconnect());
    await app.io.close();
    try {
      for (let i = 0; i < 50 && await db.collection("presence").countDocuments(); i++) await delay(20);
      await db.dropDatabase();
    } finally { await client.close(); }
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = "http://127.0.0.1:" + address.port;
  async function register(username: string) {
    const response = await fetch(url + "/auth/register", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, email: username + "@example.com", password: "long test password" }),
    });
    assert.equal(response.status, 201);
    const { user, accessToken } = await response.json();
    return { id: String(user.id), token: String(accessToken) };
  }
  async function connect(token: string, reject = false) {
    const socket: Client = io(url, {
      auth: { token }, transports: ["websocket"], reconnection: false, autoConnect: false, ackTimeout: 3000,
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
  const [a, b, c] = await Promise.all(["alice", "bobby", "carol"].map(register));
  async function change(actor: typeof a, action: string, peer: typeof a) {
    const response = await fetch(url + "/api/social/" + action, {
      method: "POST", headers: { authorization: "Bearer " + actor.token, "Content-Type": "application/json" },
      body: JSON.stringify({ userId: peer.id }),
    });
    assert.equal(response.status, 204);
  }
  const alice = await connect(a.token);
  let bob = await connect(b.token);
  const carol = await connect(c.token);
  const states: DuelState[] = [];
  const results: DuelResult[] = [];
  const resolutions: Parameters<ServerToClientEvents["duel:resolved"]>[0][] = [];
  const presence: boolean[] = [];
  const leaks: string[] = [];
  alice.on("duel:state", state => states.push(state));
  alice.on("duel:finished", result => results.push(result));
  alice.on("duel:resolved", result => resolutions.push(result));
  alice.on("presence:update", state => { if (state.userId === b.id) presence.push(state.inDuel); });
  carol.onAny(event => { if (event.startsWith("duel:")) leaks.push(event); });

  async function waitFor(predicate: () => boolean) {
    for (let i = 0; i < 400; i++) {
      if (predicate()) return;
      await delay(10);
    }
    assert.fail("Expected duel event did not arrive");
  }
  const expire = () => db.collection("quizPlays").updateMany({}, { $set: { until: new Date(0) } });
  const quota = async (token: string) => (await fetch(url + "/api/duel/quota", {
    headers: { authorization: "Bearer " + token },
  })).json();
  const latest = () => states[states.length - 1];
  const forbidden = { ok: false, status: 403 };
  const conflict = { ok: false, status: 409 };
  let duelId = "";

  await t.test("invalid credentials, non-friends, blocks and unauthorized joins are rejected", async () => {
    await connect("invalid", true);
    duelId = success(await alice.emitWithAck("duel:create", {}));
    const invite = { duelId, userId: b.id };
    assert.deepEqual(await alice.emitWithAck("duel:invite", invite), forbidden);
    await change(a, "request", b);
    await change(b, "accept", a);
    success(await alice.emitWithAck("duel:invite", invite));
    assert.deepEqual(await carol.emitWithAck("duel:accept", { duelId }), forbidden);
    assert.deepEqual(await alice.emitWithAck("duel:accept", { duelId }), forbidden);
    await change(b, "block", a);
    assert.deepEqual(await bob.emitWithAck("duel:accept", { duelId }), forbidden);
    duelId = success(await alice.emitWithAck("duel:create", {}));
    assert.deepEqual(await alice.emitWithAck("duel:invite", { ...invite, duelId }), forbidden);
    await change(b, "unblock", a);
    await change(a, "request", b);
    await change(b, "accept", a);
    success(await alice.emitWithAck("duel:invite", { ...invite, duelId }));
    success(await bob.emitWithAck("duel:accept", { duelId }));
    await waitFor(() => latest().phase === "playing" && presence.at(-1) === true);
  });

  await t.test("private submissions, five scored rounds, one atomic match and Elo result", async () => {
    for (let round = 1; round <= 5; round++) {
      await waitFor(() => latest().round === round);
      const question = latest().question!;
      assert.deepEqual(Object.keys(question).sort(), ["difficulty", "options", "prompt"]);
      const q = [...offline.questions, ...fallback("animation", true).questions].find(item => item.prompt === question.prompt)!;
      const option = question.options.indexOf(q.options[q.correctIndex]);
      const answer = { duelId, round, option };
      if (round === 1) {
        assert.deepEqual(await carol.emitWithAck("duel:answer", answer), forbidden);
        const forged = { ...answer, score: 999, elapsed: 0 };
        assert.deepEqual(await alice.emitWithAck("duel:answer", forged), { ok: false, status: 400 });
        assert.deepEqual(await alice.emitWithAck("duel:answer", { ...answer, round: 2 }), conflict);
      }
      assert.deepEqual(await alice.emitWithAck("duel:answer", answer), { ok: true, duelId });
      assert.deepEqual(await alice.emitWithAck("duel:answer", answer), conflict);
      assert.equal(resolutions.length, round - 1);
      success(await bob.emitWithAck("duel:answer", { ...answer, option: (option + 1) % 4 }));
      await waitFor(() => resolutions.length === round);
      assert.equal(resolutions.at(-1)!.correctIndex, option);
      assert.ok(offline.banter.includes(resolutions.at(-1)!.banter));
    }
    await waitFor(() => results.length === 1 && presence.at(-1) === false);
    const result = results[0];
    assert.equal(result.winner, a.id);
    assert.equal(result.reason, "complete");
    assert.ok(result.scores[0] >= 500 && result.scores[0] <= 750);
    assert.equal(result.scores[1], 0);
    assert.deepEqual(result.ratings, [1216, 1184]);
    const history = async (token: string) => (await fetch(url + "/api/social/history", {
      headers: { authorization: "Bearer " + token },
    })).json();
    const own = await history(a.token);
    assert.equal(own.rating, 1216);
    assert.equal(own.matches[0].delta, 16);
    assert.equal(own.matches[0].opponent, "bobby");
    assert.deepEqual(await history(c.token), { rating: 1200, matches: [] });
    assert.deepEqual((await matches.findOne({ _id: duelId }))?.ratings, result.ratings);
    assert.doesNotMatch(JSON.stringify(states), /correctIndex|answers|movieId|banter/);
  });

  await t.test("bilateral rematch, round timeout, reconnect and grace expiry", async () => {
    const old = { duelId };
    const denied = await alice.emitWithAck("duel:rematch", old);
    assert.ok(!denied.ok && denied.status === 429 && denied.code === "QUIZ_COOLDOWN");
    await expire();
    for (let i = 0; i < 2; i++) assert.equal(success(await alice.emitWithAck("duel:rematch", old)), duelId);
    duelId = success(await bob.emitWithAck("duel:rematch", old));
    assert.notEqual(duelId, old.duelId);
    assert.equal(success(await bob.emitWithAck("duel:rematch", old)), duelId);
    await waitFor(() => latest().duelId === duelId && latest().round === 2);
    assert.deepEqual(latest().scores, [0, 0]);
    bob.disconnect();
    await waitFor(() => latest().phase === "paused");
    await delay(60);
    assert.equal(results.length, 1);
    bob = await connect(b.token);
    await waitFor(() => latest().phase === "playing");
    assert.equal(latest().round, 2);
    bob.disconnect();
    await waitFor(() => results.length === 2);
    assert.equal(results[1].reason, "timeout");
    assert.equal(results[1].winner, a.id);
    assert.deepEqual((await matches.findOne({ _id: duelId }))?.previousRatings, [1184, 1216]);
    assert.deepEqual(results[1].ratings, [1169, 1231]);
  });

  await t.test("friends queue, repeated forfeit and no spectator deliveries", async () => {
    await expire();
    bob = await connect(b.token);
    duelId = success(await alice.emitWithAck("duel:queue", {}));
    assert.equal(success(await bob.emitWithAck("duel:queue", {})), duelId);
    await waitFor(() => latest().duelId === duelId && latest().phase === "playing");
    assert.deepEqual(await carol.emitWithAck("duel:forfeit", { duelId }), forbidden);
    for (let i = 0; i < 2; i++) success(await alice.emitWithAck("duel:forfeit", { duelId }));
    await waitFor(() => results.length === 3);
    assert.equal(results[2].winner, b.id);
    assert.equal(results[2].reason, "forfeit");
    assert.equal(await matches.countDocuments(), 3);
    assert.deepEqual(leaks, []);
  });

  await t.test("simultaneous matchmaking creates one game and blocking ends it", async () => {
    await expire();
    const before = duelId;
    const queued = await Promise.all([
      alice.emitWithAck("duel:queue", {}), bob.emitWithAck("duel:queue", {}),
    ]);
    queued.forEach(success);
    await waitFor(() => latest().phase === "playing" && latest().duelId !== before);
    duelId = latest().duelId;
    assert.deepEqual(await alice.emitWithAck("duel:create", {}), conflict);
    assert.deepEqual(await bob.emitWithAck("duel:create", {}), conflict);
    await change(a, "block", b);
    await waitFor(() => results.length === 4);
    assert.equal(results[3].duelId, duelId);
    assert.equal(results[3].winner, b.id);
    assert.deepEqual(await bob.emitWithAck("duel:rematch", { duelId }), forbidden);
    assert.equal(await matches.countDocuments(), 4);
  });

  await t.test("atomic overlapping reservations charge neither losing user nor refunded game", async () => {
    await expire();
    const store = await duelStore(db);
    const attempts = await Promise.allSettled([
      store.reserve("one", [a.id, b.id]), store.reserve("two", [a.id, c.id]),
    ]);
    assert.equal(attempts.filter(row => row.status === "fulfilled").length, 1);
    const first = attempts[0].status === "fulfilled";
    const unused = first ? c : b;
    assert.equal((await store.quota(unused.id)).available, true);
    await store.refund(first ? "two" : "one");
    assert.equal((await store.quota(a.id)).available, false);
    await store.refund(first ? "one" : "two");
    for (const user of [a, b, c]) assert.equal((await store.quota(user.id)).available, true);
  });

  const queue = { mode: "public", genre: "science" } as const;
  await t.test("blocked public queues stay separate, cancellation preserves both tokens", async () => {
    await expire();
    assert.equal((await fetch(url + "/api/duel/quota")).status, 401);
    const invalid = { ...queue, genre: "unknown" } as unknown as typeof queue;
    assert.deepEqual(await alice.emitWithAck("duel:queue", invalid), { ok: false, status: 400 });
    const first = success(await alice.emitWithAck("duel:queue", queue));
    assert.deepEqual(await alice.emitWithAck("duel:queue", queue), conflict);
    const second = success(await bob.emitWithAck("duel:queue", queue));
    assert.notEqual(first, second);
    assert.equal(latest().phase, "queued");
    success(await alice.emitWithAck("duel:forfeit", { duelId: first }));
    success(await bob.emitWithAck("duel:forfeit", { duelId: second }));
    for (const user of [a,b]) assert.equal((await quota(user.token)).remaining, 1);
  });

  await t.test("concurrent strangers match once by genre, persist Elo and enforce one hour under low load across tabs", async () => {
    const other = success(await bob.emitWithAck("duel:queue", { ...queue, genre: "maths" }));
    const start = states.length;
    const joins = await Promise.all([alice.emitWithAck("duel:queue", queue), carol.emitWithAck("duel:queue", queue)]);
    joins.forEach(success);
    await waitFor(() => latest().phase === "playing");
    const active = latest();
    assert.equal(active.genre, "science");
    assert.equal(active.mode, "public");
    assert.ok(active.players.includes(c.id));
    assert.equal(states.slice(start).filter(s => s.phase === "playing").length, 1);
    assert.equal(await db.collection("quizPlays").countDocuments(), 1);
    assert.equal((await quota(b.token)).available, true);
    success(await bob.emitWithAck("duel:forfeit", { duelId: other }));
    success(await alice.emitWithAck("duel:forfeit", { duelId: active.duelId }));
    await waitFor(() => results.length === 5);
    assert.equal(results[4].genre, "science");
    assert.equal(await matches.countDocuments(), 5);
    const tab = await connect(a.token);
    for (const [user, socket] of [[a, tab], [c, carol]] as const) {
      const status = await quota(user.token);
      assert.equal(status.available, false);
      assert.equal(status.remaining, 0);
      const ack = await socket.emitWithAck("duel:queue", queue);
      assert.ok(!ack.ok);
      assert.equal(ack.status, 429);
      assert.equal(ack.code, "QUIZ_COOLDOWN");
      assert.equal(ack.nextAvailableAt, status.nextAvailableAt);
      assert.equal(ack.retryAfterMs, Date.parse(status.nextAvailableAt) - Date.parse(ack.serverNow!));
      assert.ok(ack.retryAfterMs! <= 3600000 && ack.retryAfterMs! > 3590000);
    }
  });

  await t.test("public wildcard adopts the selected genre and ignores friend queues", async () => {
    await expire();
    const friend = success(await carol.emitWithAck("duel:queue", { genre: "animals" }));
    const any = success(await alice.emitWithAck("duel:queue", { mode: "public" }));
    assert.equal(latest().anyGenre, true);
    success(await carol.emitWithAck("duel:forfeit", { duelId: friend }));
    assert.equal(success(await carol.emitWithAck("duel:queue", { mode: "public", genre: "animals" })), any);
    await waitFor(() => latest().phase === "playing");
    assert.equal(latest().genre, "animals");
    success(await alice.emitWithAck("duel:forfeit", { duelId: any }));
    await waitFor(() => results.length === 6);
  });
});

import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { MongoClient, ObjectId } from "mongodb";
import { createApp } from "./app.js";
import { bankSchema, generate } from "./gemini.js";
import { tmdb } from "./tmdb.js";
import { offline, triviaStore } from "./trivia-store.js";

import { QuizGenre } from "@sassbox/shared";
import { generationBudget } from "./budget.js";
import { duelStore } from "./duel-store.js";
import { fallback } from "./offline.js";

test("all genre banks have five hard questions with distinct choices", () => {
  for (const genre of QuizGenre.options) for (const alternate of [false, true]) {
    const bank = fallback(genre, alternate);
    assert.equal(bank.questions.length, 5);
    for (const q of bank.questions) {
      assert.equal(q.difficulty, "hard");
      assert.equal(new Set(q.options).size, 4);
    }
  }
});
const config = {
  TMDB_READ_ACCESS_TOKEN: "test-bearer", TMDB_API_KEY: "test-key",
  GEMINI_API_KEY: "test-gemini", GEMINI_MODEL: "test-model",
};
const results = offline.questions.map(q => ({
  id: q.movieId, title: "  Test   Film ", release_date: "2001-03-04",
  genre_ids: [16, 12, 16], poster_path: "/test.jpg",
}));
const films = () => Response.json({ results });
const generated = structuredClone(offline);
generated.questions[0].prompt = "Which architecture was used by the original RenderMan software?";
const gemini = (value: unknown) => Response.json({
  candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(value) }] } }],
});

test("TMDB retries 429, falls back to API key, normalizes and caches concurrent reads", async () => {
  let calls = 0;
  const movies = tmdb(config, async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.searchParams.get("with_genres"), "16");
    calls++;
    if (calls === 1) {
      assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer test-bearer");
      assert.equal(url.searchParams.has("api_key"), false);
      return new Response(null, { status: 401 });
    }
    assert.equal(url.searchParams.get("api_key"), "test-key");
    if (calls === 2) return new Response(null, { status: 429, headers: { "Retry-After": "0" } });
    return Response.json({ results: [results[0], results[0], { ...results[1], genre_ids: [12] }] });
  });
  const [first, second] = await Promise.all([movies(), movies()]);
  assert.deepEqual(first, [{ id: 862, title: "Test Film", year: 2001, genres: [12, 16], posterPath: "/test.jpg" }]);
  assert.deepEqual(second, first);
  assert.deepEqual(await movies(), first);
  assert.equal(calls, 3);
});

test("Gemini validates JSON, known movies, answer bounds, options and banter", async () => {
  const movies = await tmdb(config, async () => films())();
  const bank = await generate(movies, config, async (url, init) => {
    assert.match(String(url), /test-model:generateContent$/);
    assert.equal(new Headers(init?.headers).get("x-goog-api-key"), config.GEMINI_API_KEY);
    assert.ok(JSON.parse(String(init?.body)).generationConfig.responseJsonSchema);
    return gemini(generated);
  });
  assert.deepEqual(bank, generated);
  await assert.rejects(generate(movies, config, async () => gemini(generated), 1000, "animation",
    [generated.questions[0].prompt]), /Repeated trivia/);
  for (const invalid of [
    { correctIndex: 4 }, { options: ["A", "B", "C"] }, { options: ["Red", "Red", "Blue", "Green"] },
    { answer: "secret" }, { difficulty: "easy" }, { difficulty: "moderate" }, { difficulty: "medium" }, { difficulty: "impossible" }, { movieId: 999999 },
    { prompt: "Which film features a cowboy?" }, { prompt: "Was REYES used to draw the film?" }, { prompt: "The answer is B. Who is the cowboy?" },
    { options: ["Rex", "Woody (correct)", "Buzz", "Slinky"] },
  ]) {
    const bad = structuredClone(generated);
    Object.assign(bad.questions[0], invalid);
    await assert.rejects(generate(movies, config, async () => gemini(bad)));
  }
  assert.equal(bankSchema.safeParse({ ...bank, banter: ["x".repeat(101), "hello"] }).success, false);
  await assert.rejects(generate(movies, config, async () => new Response("not JSON")));
  await assert.rejects(generate(movies, config, async (_url, init) => {
    await delay(500, undefined, { signal: init?.signal ?? undefined });
    return gemini(generated);
  }, 10), { name: "AbortError" });
});

const uri = process.env.TEST_MONGODB_URI;
test("trivia cache and authenticated previews", { skip: uri ? false : "set TEST_MONGODB_URI" }, async t => {
  const client = new MongoClient(uri!);
  const db = client.db("trivia_test_" + new ObjectId());
  const cache = db.collection("genreTriviaCache");
  const env = { ...process.env };
  const network = globalThis.fetch;
  let calls = 0;
  const replacement = structuredClone(generated);
  replacement.questions.forEach((q,i) => q.prompt = fallback("animation",true).questions[i].prompt);
  const mock: typeof fetch = async url => {
    calls++;
    if (String(url).includes("themoviedb.org")) return films();
    return gemini(calls === 2 ? generated : replacement);
  };
  Object.assign(process.env, config, { NODE_ENV: "test" });
  globalThis.fetch = mock;
  const app = createApp(db);
  globalThis.fetch = network;
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    server.close();
    process.env = env;
    try { await db.dropDatabase(); } finally { await client.close(); }
  });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port;
  const registered = await fetch(base + "/auth/register", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "trivia", email: "trivia@example.org", password: "a test password" }),
  });
  assert.equal(registered.status, 201);
  const headers = { Authorization: "Bearer " + (await registered.json()).accessToken };
  const url = base + "/api/trivia/";
  for (const route of ["deck", "cache-stats"]) assert.equal((await fetch(url + route)).status, 401);
  assert.equal(calls, 0);

  async function preview() {
    const response = await fetch(url + "deck", { headers });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(Object.keys(body), ["questions"]);
    assert.equal(body.questions.length, 5);
    for (const item of body.questions) {
      assert.deepEqual(Object.keys(item).sort(), ["difficulty", "options", "prompt"]);
      assert.equal(item.options.length, 4);
    }
    return body.questions[0].prompt;
  }

  assert.equal(await preview(), offline.questions[0].prompt);
  for (let i = 0; i < 100 && !await cache.findOne({ bank: { $exists: true } }); i++) await delay(10);
  assert.equal(await preview(), generated.questions[0].prompt);
  assert.deepEqual(await (await fetch(url + "cache-stats", { headers })).json(), { cached: 1 });
  assert.equal(calls, 2);
  const freshProcess = triviaStore(() => db, config, mock);
  assert.deepEqual(await freshProcess.deck(), generated);
  assert.equal(calls, 2);
  await cache.updateOne({}, { $set: { expiresAt: new Date(0) } });
  await Promise.all(Array.from({ length: 5 }, preview));
  for (let i = 0; i < 100 && calls < 3; i++) await delay(10);
  assert.equal(calls, 3);
  assert.equal(await cache.countDocuments(), 1);

  assert.equal((await fetch(url + "deck?genre=unknown", { headers })).status, 400);
  const science = fallback("science");
  const scienceStore = triviaStore(() => db, config, async (input, init) => {
    assert.match(String(input), /generativelanguage/);
    assert.match(String(init?.body), /science/);
    return gemini(science);
  });
  assert.deepEqual(await scienceStore.deck("science"), science);
  for (let i = 0; i < 100 && (await scienceStore.stats()).cached < 2; i++) await delay(10);
  assert.equal((await scienceStore.stats()).cached, 2);
  assert.deepEqual(await freshProcess.deck("science"), science);
  assert.deepEqual(await freshProcess.deck("animation"), replacement);
  const response = await fetch(url + "deck?genre=science", { headers });
  const previewBody = await response.json();
  assert.equal(previewBody.questions[0].prompt, science.questions[0].prompt);
  assert.doesNotMatch(JSON.stringify(previewBody), /correctIndex|movieId|banter/);

  const first = await scienceStore.deal("science", ["a","b"]);
  const next = await scienceStore.deal("science", ["a","b"]);
  assert.ok(next.questions.every(q => !first.questions.some(prev => prev.prompt === q.prompt)));

  for (const failure of ["tmdb", "gemini", "invalid", "unconfigured"]) {
    const model = "test-" + failure;
    let hits = 0;
    const store = triviaStore(() => db, {
      ...config, GEMINI_MODEL: model, GEMINI_API_KEY: failure === "unconfigured" ? "" : "test",
    }, async input => {
      hits++;
      if (failure === "tmdb") return new Response(null, { status: 429, headers: { "Retry-After": "90" } });
      if (String(input).includes("themoviedb.org")) return films();
      return failure === "invalid" ? gemini({ correctIndex: 0 }) : new Response(null, { status: 503 });
    });
    assert.deepEqual(await store.deck(), offline);
    const expected = failure === "unconfigured" ? 0 : failure === "tmdb" ? 1 : 2;
    for (let i = 0; i < 100 && hits < expected; i++) await delay(10);
    assert.deepEqual(await store.deck(), offline);
    assert.equal(hits, expected);
    assert.deepEqual(await store.stats(), { cached: 0 });
  }
});

test("shared request cap and fixed 1/3/6-hour deadlines", {skip: !uri}, async t => {
  const client = new MongoClient(uri!);
  const db = client.db("budget_test_" + new ObjectId());
  t.after(async () => { try { await db.dropDatabase(); } finally { await client.close(); } });
  const budget = generationBudget(db);
  const plays = await duelStore(db);
  const limit = Number(process.env.GEMINI_DAILY_REQUESTS ?? 12);
  const hour = 3600000;
  async function charge(id:string, hours:number) {
    const start = Date.now();
    await plays.reserve(id, [id,id+"b"]);
    const until = Date.parse((await plays.quota(id)).nextAvailableAt!);
    assert.ok(until >= start + hours*hour && until <= Date.now()+hours*hour);
    return until;
  }
  const deadline = await charge("low",1);
  const half = Math.ceil(limit/2);
  for(let i=0;i<half;i++) assert.ok(await budget.claim());
  await charge("mid",3);
  const claims = await Promise.all(Array.from({length:limit},()=>budget.claim()));
  assert.equal(claims.filter(Boolean).length,limit-half);
  await charge("high",6);
  assert.equal(Date.parse((await plays.quota("low")).nextAvailableAt!),deadline);
  await db.collection("generationBudget").updateMany({},{$set:{day:"2000-01-01"}});
  assert.equal(await budget.cooldown(),hour);
  assert.ok(await budget.claim());
  await budget.pause();
  await db.collection("generationBudget").updateMany({},{$set:{day:"2000-01-01"}});
  assert.equal(await budget.claim(),false);
  assert.equal(await budget.cooldown(),6*hour);
});

import { generationBudget } from "./budget.js";
import { randomInt } from "node:crypto";
import cors from "cors";
import express, { type RequestHandler } from "express";
import { type Db, ObjectId } from "mongodb";
import { QuizGenre, triviaPreviewSchema } from "@sassbox/shared";
import { bankSchema, type Bank, generate } from "./gemini.js";
import { credential, tmdb } from "./tmdb.js";

import { fallback } from "./offline.js";
export function shuffled<T>(items: readonly T[]) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const offline = fallback("animation");

interface Entry {
  genre: QuizGenre;
  difficulty: "hard"[];
  model: string;
  version: number;
  lease: ObjectId;
  expiresAt: Date;
  bank?: Bank;
}

export function triviaStore(database: () => Db, env = process.env, http = fetch) {
  const movies = tmdb(env, http);
  // Version isolates previous difficulty rules.
  const key: Pick<Entry, "model" | "version" | "difficulty"> = {
    model: env.GEMINI_MODEL?.trim() || "", version: 3, difficulty: ["hard"],
  };
  async function setup() {
    const collection = database().collection<Entry>("genreTriviaCache");
    await collection.createIndexes([
      { key: { genre: 1, difficulty: 1, model: 1, version: 1 }, unique: true },
      { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
    ]);
    return collection;
  }
  let ready: ReturnType<typeof setup> | undefined;
  function cache() {
    return ready ??= setup().catch(error => { ready = undefined; throw error; });
  }

  // A short-lived placeholder doubles as a cross-process generation lock and failure cooldown.
  async function fill(genre: QuizGenre) {
    const collection = await cache();
    const lease = new ObjectId();
    const now = Date.now();
    await collection.updateOne({ ...key, genre, expiresAt: { $lte: new Date(now) } }, {
      $set: { lease, expiresAt: new Date(now + 60_000) }, $unset: { bank: "" },
    }, { upsert: true });
    // Keep a bounded prompt history independent of the TTL sweep.
    const history = database().collection<{ _id: string; prompts: string[] }>("recentTrivia");
    const recent = (await history.findOne({ _id: genre }))?.prompts ?? [];
    const budget = generationBudget(database(), env);
    const titles = genre === "animation" ? await movies() : [];
    if (!await budget.claim()) return;
    const provider: typeof fetch = async (url, init) => {
      const response = await http(url, init);
      if (response.status === 429) await budget.pause();
      return response;
    };
    const bank = await generate(titles, env, provider, 12000, genre, recent);
    await history.updateOne({ _id: genre }, {
      $set: { prompts: [...recent, ...bank.questions.map(q => q.prompt)].slice(-15) },
    }, { upsert: true });
    await collection.updateOne({ ...key, genre, lease }, {
      $set: { bank, expiresAt: new Date(Date.now() + 24 * 3600_000) },
    });
  }

  const pending = new Set<QuizGenre>();
  async function deck(genre: QuizGenre = "animation"): Promise<Bank> {
    const backup = fallback(genre);
    try {
      const row = await (await cache()).findOne({ ...key, genre, expiresAt: { $gt: new Date() } });
      if (row) {
        const parsed = bankSchema.safeParse(row.bank);
        return parsed.success ? parsed.data : backup;
      }
      if (key.model && credential(env.GEMINI_API_KEY) &&
          (genre !== "animation" || credential(env.TMDB_READ_ACCESS_TOKEN) || credential(env.TMDB_API_KEY))) {
        // Never wait for a provider on the request path. A competing upsert may win the lease.
        if (!pending.has(genre)) {
          pending.add(genre);
          void fill(genre).catch(() => {}).finally(() => pending.delete(genre));
        }
      }
    } catch { return backup; }
    return backup;
  }

  // Keep only the last five prompts per player and genre, never the solutions.
  async function deal(genre: QuizGenre, players: string[]): Promise<Bank> {
    const bank = await deck(genre);
    const seen = database().collection<{ _id: string; prompts: string[] }>("lastDeck");
    const ids = players.map(id => genre + ":" + id);
    const previous = await seen.find({ _id: { $in: ids } }).toArray();
    const counts = new Map<string, number>();
    for (const row of previous) for (const prompt of row.prompts)
      counts.set(prompt, (counts.get(prompt) ?? 0) + 1);
    const pool = new Map([...bank.questions, ...fallback(genre).questions,
      ...fallback(genre, true).questions].map(q => [q.prompt, q]));
    const questions = shuffled([...pool.values()]).sort((a, b) =>
      (counts.get(a.prompt) ?? 0) - (counts.get(b.prompt) ?? 0)).slice(0, 5);
    const prompts = questions.map(q => q.prompt);
    await seen.bulkWrite(ids.map(_id => ({ updateOne: {
      filter: { _id }, update: { $set: { prompts } }, upsert: true,
    } })));
    // Mixing sources must not let generated banter reveal an offline option.
    const mixed = bankSchema.safeParse({ questions, banter: bank.banter });
    return mixed.success ? mixed.data : bankSchema.parse({ questions, banter: fallback(genre).banter });
  }

  async function stats() {
    const cached = await (await cache()).countDocuments({
      ...key, expiresAt: { $gt: new Date() }, bank: { $exists: true },
    });
    return { cached };
  }
  return { deck, deal, stats };
}

export function triviaRouter(store: ReturnType<typeof triviaStore>, auth: { origin: string; requireAccess: RequestHandler }) {
  const router = express.Router();

  router.use(cors({ origin: auth.origin, credentials: true }), auth.requireAccess);
  router.get("/deck", async (_req, res) => {
    const genre = QuizGenre.safeParse(_req.query.genre ?? "animation");
    if (!genre.success) return res.sendStatus(400);
    const { questions } = await store.deck(genre.data);
    res.set("Cache-Control", "no-store").json({
      questions: questions.map(({ prompt, options, difficulty }) =>
        triviaPreviewSchema.parse({ prompt, options: shuffled(options), difficulty })),
    });
  });
  if (["development", "test"].includes(process.env.NODE_ENV ?? "")) {
    router.get("/cache-stats", async (_req, res) => res.json(await store.stats()));
  }
  return router;
}

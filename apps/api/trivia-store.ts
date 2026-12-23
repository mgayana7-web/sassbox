import cors from "cors";
import express, { type RequestHandler } from "express";
import { type Db, ObjectId } from "mongodb";
import { triviaPreviewSchema } from "@sassbox/shared";
import { bankSchema, type Bank, generate } from "./gemini.js";
import { credential, tmdb } from "./tmdb.js";

export const offline = bankSchema.parse({
  questions: [
    { movieId: 862, prompt: "In Toy Story, what is the name of the cowboy doll?",
      options: ["Rex", "Woody", "Buzz", "Slinky"], correctIndex: 1, difficulty: "easy" },
    { movieId: 12, prompt: "What kind of fish is Nemo in Finding Nemo?",
      options: ["Clownfish", "Blue tang", "Pufferfish", "Angelfish"], correctIndex: 0, difficulty: "easy" },
    { movieId: 129, prompt: "Where does Chihiro work in Spirited Away?",
      options: ["A library", "A bakery", "A station", "A bathhouse"], correctIndex: 3, difficulty: "medium" },
    { movieId: 2062, prompt: "Which city is home to the restaurant in Ratatouille?",
      options: ["Rome", "Lyon", "Paris", "Nice"], correctIndex: 2, difficulty: "medium" },
    { movieId: 10681, prompt: "What is the name of the passenger starliner in WALL-E?",
      options: ["Odyssey", "Axiom", "Orion", "Pioneer"], correctIndex: 1, difficulty: "hard" },
  ],
  banter: ["That plot twist deserves popcorn.", "Your comeback just got a sequel!", "Cue the dramatic zoom."],
});

interface Entry {
  model: string;
  version: number;
  lease: ObjectId;
  expiresAt: Date;
  bank?: Bank;
}

export function triviaStore(database: () => Db, env = process.env, http = fetch) {
  const movies = tmdb(env, http);
  const key = { model: env.GEMINI_MODEL?.trim() || "", version: 1 };
  async function setup() {
    const collection = database().collection<Entry>("triviaCache");
    await collection.createIndexes([
      { key: { model: 1, version: 1 }, unique: true },
      { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
    ]);
    return collection;
  }
  let ready: ReturnType<typeof setup> | undefined;
  function cache() {
    return ready ??= setup().catch(error => { ready = undefined; throw error; });
  }

  // A short-lived placeholder doubles as a cross-process generation lock and failure cooldown.
  async function fill() {
    const collection = await cache();
    const lease = new ObjectId();
    const now = Date.now();
    await collection.updateOne({ ...key, expiresAt: { $lte: new Date(now) } }, {
      $set: { lease, expiresAt: new Date(now + 60_000) }, $unset: { bank: "" },
    }, { upsert: true });
    const bank = await generate(await movies(), env, http);
    await collection.updateOne({ ...key, lease }, {
      $set: { bank, expiresAt: new Date(Date.now() + 24 * 3600_000) },
    });
  }

  let pending: Promise<void> | undefined;
  async function deck(): Promise<Bank> {
    try {
      const row = await (await cache()).findOne({ ...key, expiresAt: { $gt: new Date() } });
      if (row) {
        const parsed = bankSchema.safeParse(row.bank);
        return parsed.success ? parsed.data : offline;
      }
      if (key.model && credential(env.GEMINI_API_KEY) &&
          (credential(env.TMDB_READ_ACCESS_TOKEN) || credential(env.TMDB_API_KEY))) {
        // Never wait for a provider on the request path. A competing upsert may win the lease.
        pending ??= fill().catch(() => {}).finally(() => { pending = undefined; });
      }
    } catch { return offline; }
    return offline;
  }

  async function stats() {
    const cached = await (await cache()).countDocuments({
      ...key, expiresAt: { $gt: new Date() }, bank: { $exists: true },
    });
    return { cached };
  }
  return { deck, stats };
}

export function triviaRouter(database: () => Db, auth: { origin: string; requireAccess: RequestHandler }) {
  const router = express.Router();
  const store = triviaStore(database);
  router.use(cors({ origin: auth.origin, credentials: true }), auth.requireAccess);
  router.get("/deck", async (_req, res) => {
    const { questions } = await store.deck();
    res.set("Cache-Control", "no-store").json({
      questions: questions.map(({ prompt, options, difficulty }) =>
        triviaPreviewSchema.parse({ prompt, options, difficulty })),
    });
  });
  if (["development", "test"].includes(process.env.NODE_ENV ?? "")) {
    router.get("/cache-stats", async (_req, res) => res.json(await store.stats()));
  }
  return router;
}

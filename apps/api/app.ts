import express from "express";
import { type Db, MongoClient } from "mongodb";
import { healthSchema, type Health } from "@sassbox/shared";
import type { DuelTiming } from "./duel.js";
import { triviaRouter, triviaStore } from "./trivia-store.js";
import { social } from "./social.js";

export function createApp(uri?: string | Db, timing?: DuelTiming) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" });
    next();
  });
  let client: MongoClient | undefined;
  function database() {
    if (!uri) throw new Error("MongoDB is not configured");
    if (typeof uri !== "string") return uri;
    client ??= new MongoClient(uri, { serverSelectionTimeoutMS: 2000 });
    return client.db();
  }
  const trivia = triviaStore(database);
  const { io, auth } = social(app, database, trivia.deal, timing);
  app.use("/api/trivia", triviaRouter(trivia, auth));

  app.get("/health", async (_req, res) => {
    let db: Health["db"] = "unconfigured";
    if (uri) {
      try {
        await database().command({ ping: 1 }, { timeoutMS: 2500 });
        db = "up";
      } catch {
        db = "down";
      }
    }
    const ok = db !== "down";
    res.status(ok ? 200 : 503).json(healthSchema.parse({ ok, db }));
  });
  return Object.assign(app, { io });
}

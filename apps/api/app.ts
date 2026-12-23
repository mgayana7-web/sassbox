import express from "express";
import { type Db, MongoClient } from "mongodb";
import { healthSchema, type Health } from "@sassbox/shared";
import { triviaRouter } from "./trivia-store.js";
import { social } from "./social.js";

export function createApp(uri?: string | Db) {
  const app = express();
  let client: MongoClient | undefined;
  function database() {
    if (!uri) throw new Error("MongoDB is not configured");
    if (typeof uri !== "string") return uri;
    client ??= new MongoClient(uri, { serverSelectionTimeoutMS: 2000 });
    return client.db();
  }
  const { io, auth } = social(app, database);
  app.use("/api/trivia", triviaRouter(database, auth));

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

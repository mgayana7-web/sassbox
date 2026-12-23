import express from "express";
import { MongoClient } from "mongodb";
import { healthSchema, type Health } from "@sassbox/shared";

export function createApp(uri?: string) {
  const app = express();
  let client: MongoClient | undefined;

  app.get("/health", async (_req, res) => {
    let db: Health["db"] = "unconfigured";
    if (uri) {
      try {
        client ??= new MongoClient(uri, { serverSelectionTimeoutMS: 2000, socketTimeoutMS: 1000 });
        await client.db().command({ ping: 1 });
        db = "up";
      } catch {
        db = "down";
      }
    }
    const ok = db !== "down";
    res.status(ok ? 200 : 503).json(healthSchema.parse({ ok, db }));
  });
  return app;
}

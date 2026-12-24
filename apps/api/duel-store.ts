import { generationBudget } from "./budget.js";
import type { DuelResult, QuizQuota, Cooldown } from "@sassbox/shared";
import { type Db, MongoServerError } from "mongodb";

export class QuizCooldown extends Error {
  constructor(readonly player: string, readonly detail: Cooldown) { super(); }
}

type Outcome = Omit<DuelResult, "ratings">;
export interface Match extends DuelResult {
  _id: string;
  finishedAt: Date;
  previousRatings: number[];
  predecessors: string[];
}

// The latest match for each player is their rating record. A single insert commits
// both Elo changes with history, including on standalone MongoDB.
export async function duelStore(db: Db) {
  const matches = db.collection<Match>("matches");
  await matches.createIndexes([
    { key: { players: 1, finishedAt: -1 } },
    // Each player's previous result can be consumed only once.
    { key: { predecessors: 1 }, unique: true },
  ]);

  async function record(outcome: Outcome): Promise<DuelResult> {
    const { duelId, players, winner } = outcome;
    for (;;) {
      const saved = await matches.findOne({ _id: duelId });
      if (saved) return { ...outcome, ratings: saved.ratings };
      const last = await Promise.all(players.map(id =>
        matches.findOne({ players: id }, { sort: { finishedAt: -1 } })));
      const previousRatings = last.map((row, i) => row ? row.ratings[row.players.indexOf(players[i])] : 1200);
      const [a, b] = previousRatings;
      const expected = 1 / (1 + 10 ** ((b - a) / 400));
      const actual = winner === null ? 0.5 : Number(winner === players[0]);
      const delta = Math.round(32 * (actual - expected));
      const ratings = [a + delta, b - delta];
      const finishedAt = new Date(Math.max(Date.now(), ...last.map(row => row ? +row.finishedAt + 1 : 0)));
      const predecessors = players.map((id, i) => id + ":" + (last[i]?._id ?? "initial"));
      try {
        await matches.insertOne({ ...outcome, _id: duelId, previousRatings, ratings, finishedAt, predecessors });
        return { ...outcome, ratings };
      } catch (error) {
        if (!(error instanceof MongoServerError && error.code === 11000)) throw error;
        // A concurrent result won. Re-read the two current ratings before retrying.
      }
    }
  }
  // One multikey insert claims both users or neither, even on standalone MongoDB.
  const plays = db.collection<{ _id: string; players: string[]; until: Date }>("quizPlays");
  await plays.createIndexes([
    { key: { players: 1 }, unique: true },
    { key: { until: 1 }, expireAfterSeconds: 0 },
  ]);
  const override = Number(process.env.QUIZ_COOLDOWN_MS);
  const budget = generationBudget(db);
  const testDuration = process.env.NODE_ENV === "test" && Number.isSafeInteger(override) && override > 0
    ? override : undefined;

  async function quota(id: string): Promise<QuizQuota> {
    const row = await plays.findOne({ players: id });
    const now = new Date();
    const until = row && row.until > now ? row.until : null;
    return { available: !until, remaining: until ? 0 : 1,
      nextAvailableAt: until?.toISOString() ?? null, serverNow: now.toISOString() };
  }

  async function check(id: string) {
    const { nextAvailableAt, serverNow } = await quota(id);
    if (nextAvailableAt) throw new QuizCooldown(id, {
      code: "QUIZ_COOLDOWN", nextAvailableAt, serverNow,
      retryAfterMs: Date.parse(nextAvailableAt) - Date.parse(serverNow),
    });
  }

  async function reserve(_id: string, players: string[]) {
    // The deadline is fixed once, even if provider load changes during play.
    const duration = testDuration ?? await budget.cooldown();
    await plays.deleteMany({ players: { $in: players }, until: { $lte: new Date() } });
    try {
      await plays.insertOne({ _id, players, until: new Date(Date.now() + duration) });
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        for (const id of players) await check(id);
      } else {
        await refund(_id);
      }
      throw error;
    }
  }

  function refund(_id: string) { return plays.deleteOne({ _id }); }
  return { record, quota, check, reserve, refund };
}

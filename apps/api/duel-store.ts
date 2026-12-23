import type { DuelResult } from "@sassbox/shared";
import { type Db, MongoServerError } from "mongodb";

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
  return { record };
}

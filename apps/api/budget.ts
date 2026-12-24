import { type Db, MongoServerError } from "mongodb";

// A shared, conservative request budget. Provider project usage is not observable here.
type Usage = { _id: string; day: string; calls: number; pausedUntil?: Date };
const hour = 3_600_000;
export function generationBudget(db: Db, env = process.env) {
  const usage = db.collection<Usage>("generationBudget");
  const limit = Number(env.GEMINI_DAILY_REQUESTS ?? 12);
  if (!Number.isSafeInteger(limit) || limit < 0) throw Error("Invalid GEMINI_DAILY_REQUESTS");
  const today = () => new Date().toISOString().slice(0, 10);

  async function claim() {
    if (!limit) return false;
    // Duplicate _id means the existing counter no longer satisfies the conditional update.
    try {
      const day = today();
      await usage.updateOne(
        {
          _id: "gemini",
          $and: [
            { $or: [{ day: { $ne: day } }, { calls: { $lt: limit } }] },
            { $or: [{ pausedUntil: { $exists: false } }, { pausedUntil: { $lte: new Date() } }] },
          ],
        },
        [
          {
            $set: {
              day,
              calls: { $cond: [{ $eq: ["$day", day] }, { $add: ["$calls", 1] }, 1] },
            },
          },
        ],
        { upsert: true },
      );
      return true;
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) return false;
      throw error;
    }
  }

  async function cooldown() {
    const row = await usage.findOne({ _id: "gemini" });
    if (!limit || (row?.pausedUntil && row.pausedUntil > new Date())) return 6 * hour;
    const fraction = (row?.day === today() ? row.calls : 0) / limit;
    return (fraction >= 0.8 ? 6 : fraction >= 0.5 ? 3 : 1) * hour;
  }

  function pause() {
    return usage.updateOne({ _id: "gemini" }, { $max: { pausedUntil: new Date(Date.now() + hour) } });
  }
  return { claim, cooldown, pause };
}

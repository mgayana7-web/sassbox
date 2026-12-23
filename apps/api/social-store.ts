import { type Db, ObjectId } from "mongodb";
import { dmSchema } from "@sassbox/shared";

interface Pair { low: string; high: string }
interface Friendship extends Pair {
  status: "pending" | "accepted" | "blocked";
  requester?: string;
  blockers?: string[];
}
interface Message extends Pair {
  _id: ObjectId;
  senderId: string;
  recipientId: string;
  createdAt: Date;
  text: string;
}
interface Presence {
  _id: string;
  userId: string;
  inDuel: boolean;
  expiresAt: Date;
}

export class SocialError extends Error {
  constructor(readonly status: number) { super(); }
}

export async function socialStore(db: Db) {
  const friends = db.collection<Friendship>("friendships");
  const messages = db.collection<Message>("directMessages");
  const presence = db.collection<Presence>("presence");
  await friends.createIndexes([
    { key: { low: 1, high: 1 }, unique: true },
    { key: { low: 1, status: 1 } }, { key: { high: 1, status: 1 } },
  ]);
  await messages.createIndex({ low: 1, high: 1, createdAt: -1, _id: -1 });
  await presence.createIndexes([
    { key: { userId: 1, expiresAt: 1 } },
    { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ]);

  // Serialize authorization and delivery with relationship changes on this API instance.
  const pending = new Map<string, Promise<void>>();
  async function pair<T>(a: string, b: string, work: (key: Pair) => Promise<T>) {
    if (a === b) throw new SocialError(400);
    const key = a < b ? { low: a, high: b } : { low: b, high: a };
    const id = key.low + key.high;
    const prior = pending.get(id);
    let release!: () => void;
    const done = new Promise<void>(resolve => { release = resolve; });
    pending.set(id, done);
    await prior;
    try { return await work(key); }
    finally {
      release();
      if (pending.get(id) === done) pending.delete(id);
    }
  }

  async function change(actor: string, other: string, action: string) {
    return pair(actor, other, async key => {
      if (!await db.collection("users").findOne({ _id: new ObjectId(other) }, { projection: { _id: 1 } }))
        throw new SocialError(404);
      const row = await friends.findOne(key);
      if (action === "block") {
        await friends.updateOne(key, {
          $set: { status: "blocked" }, $unset: { requester: "" }, $addToSet: { blockers: actor },
        }, { upsert: true });
        return;
      }
      if (action === "unblock") {
        const updated = await friends.updateOne({ ...key, blockers: actor }, { $pull: { blockers: actor } });
        if (!updated.modifiedCount) throw new SocialError(403);
        await friends.deleteOne({ ...key, status: "blocked", blockers: { $size: 0 } });
        return;
      }
      if (row?.status === "blocked") throw new SocialError(403);
      if (action === "request") {
        if (row) throw new SocialError(409);
        await friends.insertOne({ ...key, status: "pending", requester: actor });
        return;
      }
      if (action === "remove") {
        const removed = await friends.deleteOne({ ...key, status: "accepted" });
        if (!removed.deletedCount) throw new SocialError(409);
        return;
      }
      const incoming = { ...key, status: "pending" as const, requester: other };
      const changed = action === "accept"
        ? (await friends.updateOne(incoming, { $set: { status: "accepted" }, $unset: { requester: "" } })).modifiedCount
        : (await friends.deleteOne(incoming)).deletedCount;
      if (!changed) throw new SocialError(403);
    });
  }

  const accepted = (key: Pair) => friends.findOne({ ...key, status: "accepted" });
  async function peers(id: string) {
    const rows = await friends.find({ status: "accepted", $or: [{ low: id }, { high: id }] }).toArray();
    return rows.map(row => row.low === id ? row.high : row.low);
  }

  function format({ _id, senderId, recipientId, text, createdAt }: Message) {
    return dmSchema.parse({ id: _id.toHexString(), senderId, recipientId, text, createdAt: createdAt.toISOString() });
  }

  async function history(id: string, other: string, limit: number, cursor?: string) {
    return pair(id, other, async key => {
      if (!await accepted(key)) throw new SocialError(403);
      const edge = cursor && await messages.findOne({ ...key, _id: new ObjectId(cursor) });
      if (cursor && !edge) throw new SocialError(400);
      const before = edge ? { $or: [
        { createdAt: { $lt: edge.createdAt } },
        { createdAt: edge.createdAt, _id: { $lt: edge._id } },
      ] } : {};
      const rows = await messages.find({ ...key, ...before }).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).toArray();
      return {
        messages: rows.slice(0, limit).map(format),
        nextCursor: rows.length > limit ? rows[limit - 1]._id.toHexString() : null,
      };
    });
  }
  return { friends, pair, accepted, change, peers, history, messages, format, presence };
}

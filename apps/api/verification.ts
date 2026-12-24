import { randomInt, createHmac } from "node:crypto";
import { type Db, MongoServerError } from "mongodb";

type Challenge = {
  _id: string;
  digest: string;
  expiresAt: Date;
  resendAt: Date;
  attempts: number;
};

export function emailVerification(database: () => Db, secret: string, env = process.env, http = fetch) {
  const enabled = env.NODE_ENV === "production" || env.EMAIL_VERIFICATION === "true";
  const from = env.EMAIL_FROM?.trim();
  const key = env.RESEND_API_KEY?.trim();
  if (enabled && (!key || !from)) throw Error("Set EMAIL_FROM and RESEND_API_KEY for email verification");
  const digest = (email: string, code: string) =>
    createHmac("sha256", secret)
      .update(JSON.stringify(["signup", email, code]))
      .digest("hex");
  async function setup() {
    const rows = database().collection<Challenge>("emailChallenges");
    await rows.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    return rows;
  }
  let ready: ReturnType<typeof setup> | undefined;
  const store = () =>
    (ready ??= setup().catch((error) => {
      ready = undefined;
      throw error;
    }));

  async function send(email: string) {
    const rows = await store();
    const code = randomInt(1_000_000).toString().padStart(6, "0");
    const hash = digest(email, code);
    try {
      await rows.updateOne(
        { _id: email, resendAt: { $lte: new Date() } },
        {
          $set: {
            digest: hash,
            attempts: 0,
            expiresAt: new Date(Date.now() + 600_000),
            resendAt: new Date(Date.now() + 60_000),
          },
        },
        { upsert: true },
      );
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) return false;
      throw error;
    }
    try {
      const response = await http("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(6000),
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [email],
          subject: "Verify your SassBox account",
          text:
            "Your SassBox code is " +
            code +
            ". It expires in 10 minutes. Never share it. Ignore this email if you did not sign up.",
        }),
      });
      await response.body?.cancel();
      if (!response.ok) throw Error("Delivery failed");
      return true;
    } catch {
      await rows.deleteOne({ _id: email, digest: hash });
      throw Error("Email delivery unavailable");
    }
  }

  async function consume(email: string, code: unknown) {
    if (typeof code !== "string" || !/^[0-9]{6}$/.test(code)) return false;
    const rows = await store();
    const active = { _id: email, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } };
    const hash = digest(email, code);
    const challenge = await rows.findOneAndUpdate(active, { $inc: { attempts: 1 } });
    if (!challenge || challenge.digest !== hash) return false;
    return (
      (await rows.deleteOne({ _id: email, digest: hash, expiresAt: { $gt: new Date() } })).deletedCount === 1
    );
  }

  return { enabled, send, consume };
}

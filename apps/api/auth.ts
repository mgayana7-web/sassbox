import { emailVerification } from "./verification.js";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { loginSchema, registerSchema, userSchema, type PublicUser } from "@sassbox/shared";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type RequestHandler, type Request, type Response, type ErrorRequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import { jwtVerify, SignJWT } from "jose";
import { type Db, MongoServerError, ObjectId } from "mongodb";

interface User extends Omit<PublicUser, "id"> {
  _id: ObjectId;
  passwordHash: string;
  createdAt: Date;
}
interface Session {
  _id: ObjectId;
  userId: ObjectId;
  digest: string;
  expiresAt: Date;
}

async function model(db: Db) {
  const users = db.collection<User>("users");
  const sessions = db.collection<Session>("sessions");
  await users.createIndexes([
    { key: { email: 1 }, unique: true },
    { key: { username: 1 }, unique: true },
  ]);
  await sessions.createIndexes([
    { key: { digest: 1 }, unique: true },
    { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ]);
  return { users, sessions };
}

const lifetime = 30 * 24 * 60 * 60 * 1000;
const token = () => randomBytes(32).toString("base64url");
const unauthorized = (res: Response) => res.status(401).json({ error: "Unauthorized" });
const publicUser = (user: User) => userSchema.parse({ ...user, id: user._id.toHexString() });

export function authRouter(database: () => Db, revoke: (sid: string) => void) {
  const router = express.Router();
  const origin = new URL(process.env.CLIENT_ORIGIN || "http://localhost:5173").origin;
  const production = process.env.NODE_ENV === "production";
  function secret(value?: string) {
    if (value && value.length >= 32 && !value.startsWith("change-me")) return value;
    if (production) throw new Error("Configure both JWT secrets with at least 32 random characters");
    return token();
  }
  const key = Buffer.from(secret(process.env.JWT_ACCESS_SECRET));
  const refreshKey = secret(process.env.JWT_REFRESH_SECRET);
  if (key.toString() === refreshKey) throw new Error("JWT secrets must be distinct");
  const verification = emailVerification(database, refreshKey);
  const digest = (value: string) => createHmac("sha256", refreshKey).update(value).digest("hex");
  const cookie = {
    httpOnly: true, path: "/auth", secure: production,
    sameSite: production ? "none" as const : "lax" as const,
  };
  let ready: ReturnType<typeof model> | undefined;
  function store() {
    return ready ??= model(database()).catch(error => {
      ready = undefined;
      throw error;
    });
  }

  router.use(cors({ origin, credentials: true }));
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    const source = req.get("Origin");
    if ((source && source !== origin) ||
        (!source && (req.get("Sec-Fetch-Site") === "cross-site" || (production && req.headers.cookie)))) {
      return res.sendStatus(403);
    }
    next();
  });
  router.use(rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
  router.use(["/register", "/login"], rateLimit({ windowMs: 60_000, limit: 10 }));
  router.use(express.json({ limit: "8kb" }), cookieParser());

  async function issue(res: Response, user: User, sid: ObjectId, refresh: string) {
    const accessToken = await new SignJWT({ sid: sid.toHexString() })
      .setProtectedHeader({ alg: "HS256" }).setSubject(user._id.toHexString())
      .setIssuedAt().setJti(randomUUID()).setExpirationTime("15m").sign(key);
    res.cookie("refresh", refresh, { ...cookie, maxAge: lifetime });
    res.json({ user: publicUser(user), accessToken });
  }

  async function start(res: Response, user: User) {
    const { sessions } = await store();
    const refresh = token();
    const sid = new ObjectId();
    await sessions.insertOne({
      _id: sid, userId: user._id, digest: digest(refresh), expiresAt: new Date(Date.now() + lifetime),
    });
    await issue(res, user, sid, refresh);
  }

  router.post("/register", async (req, res) => {
    const input = registerSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Invalid registration" });
    const { email, username, password } = input.data;
    const { users } = await store();
    if (verification.enabled) {
      if (await users.findOne({ $or: [{ email }, { username }] }, { projection: { _id: 1 } }))
        return res.status(409).json({ error: "Email or username unavailable" });
      if (req.body.code === undefined) {
        if (!await verification.send(email)) return res.sendStatus(429);
        return res.status(202).json({ verificationRequired: true });
      }
      if (!await verification.consume(email, req.body.code)) return res.sendStatus(422);
    }
    const user: User = {
      _id: new ObjectId(), email, username, createdAt: new Date(),
      passwordHash: await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 }),
    };
    try {
      await users.insertOne(user);
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000)
        return res.status(409).json({ error: "Email or username unavailable" });
      throw error;
    }
    await start(res.status(201), user);
  });

  router.post("/login", async (req, res) => {
    const input = loginSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ error: "Invalid login" });
    const { users } = await store();
    const user = await users.findOne({ email: input.data.email });
    if (!user || !await verify(user.passwordHash, input.data.password)) return unauthorized(res);
    await start(res, user);
  });

  function current(req: Request) {
    const value = req.cookies.refresh;
    return typeof value === "string" && /^[\w-]{43}$/.test(value) ? digest(value) : undefined;
  }

  router.post("/refresh", async (req, res) => {
    const previous = current(req);
    if (!previous) return unauthorized(res);
    const { sessions, users } = await store();
    const refresh = token();
    // Compare and replace in one write, even when two tabs refresh at once.
    const session = await sessions.findOneAndUpdate(
      { digest: previous, expiresAt: { $gt: new Date() } },
      { $set: { digest: digest(refresh), expiresAt: new Date(Date.now() + lifetime) } },
    );
    if (!session) return unauthorized(res);
    const user = await users.findOne({ _id: session.userId });
    if (!user) return unauthorized(res);
    await issue(res, user, session._id, refresh);
  });

  router.post("/logout", async (req, res) => {
    const previous = current(req);
    if (previous) {
      const session = await (await store()).sessions.findOneAndDelete({ digest: previous });
      if (session) revoke(session._id.toHexString());
    }
    res.clearCookie("refresh", cookie).sendStatus(204);
  });

  async function verifyAccess(bearer?: string) {
    if (!bearer) return;
    const jwt = await jwtVerify(bearer, key, { algorithms: ["HS256"] }).catch(() => null);
    const { sub, sid, exp } = jwt?.payload ?? {};
    if (!sub || !exp || typeof sid !== "string" || !ObjectId.isValid(sub) || !ObjectId.isValid(sid)) return;
    const { users, sessions } = await store();
    const userId = new ObjectId(sub);
    const session = await sessions.findOne({ _id: new ObjectId(sid), userId, expiresAt: { $gt: new Date() } });
    if (!session) return;
    const user = await users.findOne({ _id: userId });
    if (user) return { user: publicUser(user), sid, expires: exp * 1000 };
  }

  const requireAccess: RequestHandler = async (req, res, next) => {
    const access = await verifyAccess(req.get("Authorization")?.match(/^Bearer (\S+)$/i)?.[1]);
    if (!access) return unauthorized(res);
    res.locals.user = access.user;
    next();
  };
  router.get("/me", requireAccess, (_req, res) => res.json({ user: res.locals.user }));

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error.status === 400 || error.status === 413) return res.sendStatus(error.status);
    res.status(503).json({ error: "Authentication unavailable" });
  };
  router.use(onError);
  return { router, verifyAccess, requireAccess, origin };
}

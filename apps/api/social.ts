import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { type Db, ObjectId } from "mongodb";
import { Server } from "socket.io";
import {
  type QuizGenre, type ClientToServerEvents, type ServerToClientEvents, dmBodySchema, dmPageSchema,
  dmSendSchema, friendTargetSchema, presenceSchema, registerSchema, userIdSchema,
} from "@sassbox/shared";
import { duels, type DuelTiming } from "./duel.js";
import type { Bank } from "./gemini.js";
import type { Match } from "./duel-store.js";
import { authRouter } from "./auth.js";
import { socialStore, SocialError } from "./social-store.js";

const room = (id: string) => "user:" + id;
const status = (error: unknown) => error instanceof SocialError ? error.status : 503;

export function social(app: express.Express, database: () => Db, deck: (genre: QuizGenre, players: string[]) => Promise<Bank>, timing?: DuelTiming) {
  const auth = authRouter(database, sid => io.in("session:" + sid).disconnectSockets(true));
  const io = new Server<ClientToServerEvents, ServerToClientEvents>({
    cors: { origin: auth.origin, credentials: true },
  });
  app.use("/auth", auth.router);
  let ready: ReturnType<typeof socialStore> | undefined;
  function store() {
    return ready ??= socialStore(database()).catch(error => {
      ready = undefined;
      throw error;
    });
  }

  async function send(senderId: string, recipientId: string, text: string) {
    const model = await store();
    return model.pair(senderId, recipientId, async key => {
      if (!await model.accepted(key)) throw new SocialError(403);
      const row = { ...key, _id: new ObjectId(), senderId, recipientId, text, createdAt: new Date() };
      await model.messages.insertOne(row);
      const message = model.format(row);
      io.to(room(recipientId)).emit("dm:receive", message);
      return message;
    });
  }

  async function state(userId: string) {
    const sockets = io.sockets.adapter.rooms.get(room(userId));
    const entries = await (await store()).presence.find({
      userId, expiresAt: { $gt: new Date() }, _id: { $in: [...(sockets ?? [])] },
    }).toArray();
    return presenceSchema.parse({ userId, online: entries.length > 0, inDuel: games.inDuel(userId) });
  }

  async function broadcast(id: string, only?: string) {
    const model = await store();
    const peers = only ? [only] : await model.peers(id);
    const snapshot = await state(id);
    await Promise.all(peers.map(peer => model.pair(id, peer, async key => {
      if (await model.accepted(key)) io.to(room(peer)).emit("presence:update", snapshot);
    })));
  }

  const games = duels(io, database, store, deck, async id => {
    await (await store()).presence.updateMany({ userId: id }, { $set: { inDuel: games.inDuel(id) } });
    await broadcast(id);
  }, timing);

  app.route("/api/duel/quota").options(cors({ origin: auth.origin, credentials: true })).get(cors({ origin: auth.origin, credentials: true }), auth.requireAccess,
    async (_req, res) => {
      res.set("Cache-Control", "no-store").json(await games.quota(res.locals.user.id));
    });
  const router = express.Router();
  router.use(cors({ origin: auth.origin, credentials: true }), auth.requireAccess, express.json({ limit: "16kb" }));
  for (const action of ["request", "accept", "decline", "remove", "block", "unblock"]) {
    router.post("/" + action, async (req, res) => {
      let target = req.body;
      if (action === "request" && target?.username) {
        const parsed = registerSchema.shape.username.safeParse(target.username);
        if (!parsed.success) throw new SocialError(400);
        const user = await database().collection("users").findOne({ username: parsed.data }, { projection: { _id: 1 } });
        if (!user) throw new SocialError(404);
        target = { userId: user._id.toHexString() };
      }
      const input = friendTargetSchema.safeParse(target);
      if (!input.success) throw new SocialError(400);
      const actor = res.locals.user.id;
      const { userId } = input.data;
      await (await store()).change(actor, userId, action);
      if (action === "block" || action === "remove") games.relationshipEnded(actor, userId);
      if (action === "accept") await Promise.all([broadcast(actor, userId), broadcast(userId, actor)]);
      res.sendStatus(204);
    });
  }

  async function names(ids: string[]) {
    const users = await database().collection("users").find(
      { _id: { $in: ids.map(id => new ObjectId(id)) } }, { projection: { username: 1 } },
    ).toArray();
    return new Map(users.map(user => [user._id.toHexString(), user.username]));
  }

  router.get("/contacts", async (_req, res) => {
    const id: string = res.locals.user.id;
    const rows = await (await store()).friends.find({
      $and: [
        { $or: [{ low: id }, { high: id }] },
        { $or: [{ status: "pending" }, { blockers: id }] },
      ],
    }).toArray();
    const contacts = rows.map(row => ({
      userId: row.low === id ? row.high : row.low,
      kind: row.status === "blocked" ? "blocked" : row.requester === id ? "sent" : "received",
    }));
    const users = await names(contacts.map(c => c.userId));
    res.json({ contacts: contacts.map(c => ({ ...c, username: users.get(c.userId) })) });
  });

  router.get("/history", async (_req, res) => {
    const id: string = res.locals.user.id;
    const rows = await database().collection<Match>("matches")
      .find({ players: id }).sort({ finishedAt: -1 }).limit(50).toArray();
    const users = await names(rows.map(row => row.players[1 - row.players.indexOf(id)]));
    const matches = rows.map(row => {
      const i = row.players.indexOf(id);
      return {
        genre: row.genre ?? "animation", mode: row.mode ?? "friends", duelId: row.duelId, finishedAt: row.finishedAt, reason: row.reason,
        opponent: users.get(row.players[1 - i]), score: row.scores[i], against: row.scores[1 - i],
        outcome: !row.winner ? "Draw" : row.winner === id ? "Win" : "Loss",
        rating: row.ratings[i], delta: row.ratings[i] - row.previousRatings[i],
      };
    });
    res.json({ rating: matches[0]?.rating ?? 1200, matches });
  });
  router.get("/friends", async (_req, res) => {
    const model = await store();
    const id = res.locals.user.id;
    const ids = await model.peers(id);
    const users = await database().collection("users").find(
      { _id: { $in: ids.map(value => new ObjectId(value)) } }, { projection: { username: 1 } },
    ).toArray();
    const friends = await Promise.all(users.map(user => {
      const peer = user._id.toHexString();
      return model.pair(id, peer, async key => {
        if (await model.accepted(key)) return { username: user.username, ...await state(peer) };
      });
    }));
    res.json({ friends: friends.filter(Boolean) });
  });

  router.get("/dm/:userId", async (req, res) => {
    const peer = userIdSchema.safeParse(req.params.userId);
    const query = dmPageSchema.safeParse(req.query);
    if (!peer.success || !query.success) throw new SocialError(400);
    res.json(await (await store()).history(res.locals.user.id, peer.data, query.data.limit, query.data.cursor));
  });
  router.post("/dm/:userId", async (req, res) => {
    const peer = userIdSchema.safeParse(req.params.userId);
    const body = dmBodySchema.safeParse(req.body);
    if (!peer.success || !body.success) throw new SocialError(400);
    res.status(201).json(await send(res.locals.user.id, peer.data, body.data.text));
  });
  const errors: ErrorRequestHandler = (error, _req, res, _next) => {
    res.sendStatus([400, 413].includes(error.status) ? error.status : status(error));
  };
  router.use(errors);
  app.use("/api/social", router);

  io.use(async (socket, next) => {
    const { auth: input, headers } = socket.handshake;
    const token = input?.token ?? input?.accessToken ?? headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    try {
      if (headers.origin && headers.origin !== auth.origin) return next(new Error("Unauthorized"));
      const access = typeof token === "string" && await auth.verifyAccess(token);
      if (!access) return next(new Error("Unauthorized"));
      await store();
      socket.data = { ...access, token };
      next();
    } catch { next(new Error("Unavailable")); }
  });

  io.on("connection", socket => {
    const { user, sid, expires, token } = socket.data;
    const id: string = user.id;
    socket.join("session:" + sid);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, expires - Date.now()));
    const close = () => { socket.disconnect(true); };
    async function active() {
      const access = await auth.verifyAccess(token);
      if (!socket.connected || !access) {
        close();
        throw new SocialError(401);
      }
    }

    async function update() {
      const model = await store();
      await active();
      socket.join(room(id));
      games.connected(id);
      await model.presence.replaceOne({ _id: socket.id }, {
        userId: id, inDuel: games.inDuel(id), expiresAt: new Date(expires),
      }, { upsert: true });
      await broadcast(id);
    }
    const changes = update().catch(close);
    socket.on("session:sync", async ack => {
      await changes;
      if (socket.connected && typeof ack === "function") ack(games.hasRoom(id));
    });
    games.bind(socket, id, async () => {
      await changes;
      await active();
    });
    socket.on("disconnect", () => {
      clearTimeout(timer);
      games.disconnected(id);
      void changes.then(async () => {
        await (await store()).presence.deleteOne({ _id: socket.id });
        await broadcast(id);
      }).catch(() => console.warn("Presence cleanup failed"));
    });
    socket.on("dm:send", async (input, ack) => {
      const reply = typeof ack === "function" ? ack : () => {};
      const parsed = dmSendSchema.safeParse(input);
      if (!parsed.success) return reply({ ok: false, status: 400 });
      try {
        await active();
        const message = await send(id, parsed.data.recipientId, parsed.data.text);
        reply({ ok: true, message });
      } catch (error) { reply({ ok: false, status: status(error) }); }
    });
  });
  return { io, auth };
}

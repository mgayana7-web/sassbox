import { shuffled } from "./trivia-store.js";
import { type Db, ObjectId } from "mongodb";
import type { Server, Socket } from "socket.io";
import type { ZodType } from "zod";
import {
  duelInputs, type ClientToServerEvents, type ServerToClientEvents, type DuelState,
  QuizGenre, type DuelResult, type DuelAck,
} from "@sassbox/shared";
import type { Bank } from "./gemini.js";
import { SocialError, type socialStore } from "./social-store.js";
import { duelStore, QuizCooldown } from "./duel-store.js";

export type DuelTiming = { roundMs: number; graceMs: number; lobbyMs: number };
const defaults = { roundMs: 15000, graceMs: 20000, lobbyMs: 60000 };
type LiveSocket = Socket<ClientToServerEvents, ServerToClientEvents>;
type Room = {
  genre: QuizGenre;
  mode: DuelState["mode"];
  starting?: boolean;
  anyGenre?: boolean;
  id: string;
  players: string[];
  phase: DuelState["phase"] | "saving" | "finished";
  bank?: Bank;
  round: number;
  scores: number[];
  points: Map<string, number>;
  deadline: number;
  remaining: number;
  grace: Map<string, number>;
  away: Map<string, number>;
  timer?: NodeJS.Timeout;
  votes: Set<string>;
  nextId?: string;
};

export function pointsFor(correct: boolean, remaining: number, duration: number) {
  return correct ? 100 + Math.floor(50 * Math.min(1, Math.max(0, remaining / duration))) : 0;
}

export function duels(
  io: Server<ClientToServerEvents, ServerToClientEvents>,
  database: () => Db,
  social: () => ReturnType<typeof socialStore>,
  deck: (genre: QuizGenre, players: string[]) => Promise<Bank>,
  presence: (id: string) => Promise<void>,
  timing = defaults,
) {
  const rooms = new Map<string, Room>();
  const slots = new Map<string, Room>();
  const online = (id: string) => !!io.sockets.adapter.rooms.get("user:" + id)?.size;
  const audience = (r: Room) => io.to(r.players.map(id => "user:" + id));
  const inDuel = (id: string) => !!slots.get(id)?.bank;
  let history: ReturnType<typeof duelStore> | undefined;

  function store() {
    return history ??= duelStore(database()).catch(error => { history = undefined; throw error; });
  }

  function notify(r: Room) {
    for (const id of r.players) void presence(id).catch(() => console.warn("Duel presence update failed"));
  }

  function schedule(r: Room, ms: number, work: () => void) {
    clearTimeout(r.timer);
    r.deadline = Date.now() + ms;
    r.timer = setTimeout(work, ms);
    r.timer.unref();
  }

  function publish(r: Room) {
    const { phase, players, scores, round, deadline } = r;
    if (phase === "saving" || phase === "finished") return;
    const state: DuelState = { genre: r.genre, mode: r.mode, duelId: r.id, phase, players, scores, round, deadline, serverTime: Date.now(), submitted: false };
    if (phase === "queued" && r.anyGenre) state.anyGenre = true;
    if (phase === "playing") {
      const { prompt, options, difficulty } = r.bank!.questions[round - 1];
      state.question = { prompt, options, difficulty };
    }
    for (const id of players) {
      io.to("user:" + id).emit("duel:state", { ...state, submitted: r.points.has(id) });
    }
  }

  function release(r: Room) {
    clearTimeout(r.timer);
    for (const id of r.players) if (slots.get(id) === r) slots.delete(id);
    if (r.bank) notify(r);
  }

  function cancel(r: Room) {
    r.phase = "cancelled";
    release(r);
    schedule(r, timing.lobbyMs, () => rooms.delete(r.id));
    publish(r);
  }

  function lobby(id: string, genre: QuizGenre, queued?: DuelState["mode"], anyGenre = false) {
    if (slots.has(id)) throw new SocialError(409);
    const r: Room = {
      genre, anyGenre, mode: queued ?? "friends", id: new ObjectId().toHexString(), players: [id], phase: queued ? "queued" : "lobby",
      scores: [0, 0], round: 0, points: new Map(), grace: new Map(), away: new Map(),
      remaining: 0, deadline: 0, votes: new Set(),
    };
    rooms.set(r.id, r);
    slots.set(id, r);
    schedule(r, timing.lobbyMs, () => cancel(r));
    publish(r);
    return r;
  }

  function finish(r: Room, reason: DuelResult["reason"], loser?: string) {
    if (r.phase !== "playing" && r.phase !== "paused") return;
    clearTimeout(r.timer);
    r.phase = "saving";
    const [a, b] = r.scores;
    const winner = loser ? r.players.find(id => id !== loser)! : a === b ? null : r.players[a > b ? 0 : 1];
    async function save() {
      try {
        const result = await (await store()).record({
          genre: r.genre, mode: r.mode,
          duelId: r.id, players: r.players, scores: r.scores, reason, winner,
        });
        r.phase = "finished";
        release(r);
        audience(r).emit("duel:finished", result);
        schedule(r, timing.lobbyMs, () => rooms.delete(r.id));
      } catch {
        // Do not release player slots until the idempotent write is acknowledged.
        schedule(r, 2000, () => void save());
      }
    }
    void save();
  }

  function resolveRound(r: Room) {
    if (r.phase !== "playing") return;
    const { questions, banter } = r.bank!;
    r.scores = r.players.map((id, i) => r.scores[i] + (r.points.get(id) ?? 0));
    audience(r).emit("duel:resolved", {
      duelId: r.id, round: r.round, scores: r.scores,
      correctIndex: questions[r.round - 1].correctIndex, banter: banter[(r.round - 1) % banter.length],
    });
    if (r.round === questions.length) finish(r, "complete");
    else nextRound(r);
  }

  function nextRound(r: Room) {
    r.round++;
    r.points.clear();
    r.phase = "playing";
    schedule(r, timing.roundMs, () => resolveRound(r));
    publish(r);
  }

  async function start(r: Room, peer: string, queued?: Room) {
    const host = r.players[0];
    if (r.starting || host === peer || slots.get(host) !== r || slots.get(peer) !== (queued ?? r))
      throw new SocialError(409);
    r.starting = true;
    if (queued) queued.starting = true;
    const valid = () => slots.get(host) === r && slots.get(peer) === (queued ?? r) && online(host) && online(peer);
    try {
      const bank = await deck(r.genre, [host, peer]);
      const model = await store();
      if (!valid()) throw new SocialError(409);
      await model.reserve(r.id, [host, peer]);
      try {
        if (!valid()) throw new SocialError(409);
        const result = play(r, peer, bank);
        if (queued) {
          clearTimeout(queued.timer);
          queued.phase = "cancelled";
          rooms.delete(queued.id);
        }
        return result;
      } catch (error) {
        await model.refund(r.id);
        throw error;
      }
    } catch (error) {
      for (const room of [r, queued]) if (room && room.phase !== "cancelled") cancel(room);
      throw error;
    }
  }

  function play(r: Room, peer: string, bank: Bank) {
    if (!online(peer) || !online(r.players[0])) throw new SocialError(409);
    r.players = [r.players[0], peer];
    slots.set(peer, r);
    // Shuffle a private copy so preview positions and previous games give no index.
    r.bank = { ...bank, questions: shuffled(bank.questions).map(q => {
      const options = shuffled(q.options);
      return { ...q, options, correctIndex: options.indexOf(q.options[q.correctIndex]) };
    }) };
    nextRound(r);
    notify(r);
    return r.id;
  }

  function pause(r: Room) {
    r.phase = "paused";
    const first = Math.min(...r.away.values());
    schedule(r, Math.max(0, first - Date.now()), () => {
      const loser = [...r.away].find(([, until]) => until === first)?.[0];
      finish(r, "timeout", loser);
    });
    publish(r);
  }

  function disconnected(id: string) {
    const r = slots.get(id);
    if (!r || online(id) || r.phase === "saving") return;
    if (!r.bank) return cancel(r);
    if (r.phase === "playing") r.remaining = Math.max(0, r.deadline - Date.now());
    r.away.set(id, Date.now() + (r.grace.get(id) ?? timing.graceMs));
    pause(r);
  }

  function connected(id: string) {
    const r = slots.get(id);
    if (!r) return;
    const until = r.away.get(id);
    if (r.phase === "paused" && until !== undefined) {
      if (until <= Date.now()) return finish(r, "timeout", id);
      r.grace.set(id, until - Date.now());
      r.away.delete(id);
      if (r.away.size) return pause(r);
      r.phase = "playing";
      schedule(r, r.remaining, () => resolveRound(r));
    }
    publish(r);
  }

  function relationshipEnded(id: string, peer: string) {
    const r = slots.get(id);
    if (!r?.players.includes(peer)) return;
    if (r.bank) finish(r, "forfeit", id);
    else cancel(r);
  }

  function bind(socket: LiveSocket, id: string, active: () => Promise<void>) {
    function member(duelId: string) {
      const r = rooms.get(duelId);
      if (!r || !r.players.includes(id)) throw new SocialError(403);
      return r;
    }
    async function available() {
      if (slots.has(id)) throw new SocialError(409);
      await (await store()).check(id);
      if (!socket.connected) throw new SocialError(409);
    }
    async function friends(peer: string, work: () => string | Promise<string>) {
      const model = await social();
      return model.pair(id, peer, async key => {
        if (!await model.accepted(key)) throw new SocialError(403);
        if (!socket.connected || !online(peer)) throw new SocialError(409);
        return work();
      });
    }

    function command<T>(schema: ZodType<T>, run: (data: T) => string | Promise<string>) {
      return async (input: T, ack: (result: DuelAck) => void) => {
        const reply = typeof ack === "function" ? ack : () => {};
        const parsed = schema.safeParse(input);
        if (!parsed.success) return reply({ ok: false, status: 400 });
        try {
          await active();
          const duelId = await run(parsed.data);
          reply({ ok: true, duelId });
        } catch (error) {
          if (error instanceof QuizCooldown) {
            return reply(error.player === id ? { ok: false, status: 429, ...error.detail } : { ok: false, status: 409 });
          }
          reply({ ok: false, status: error instanceof SocialError ? error.status : 503 });
        }
      };
    }

    socket.on("duel:create", command(duelInputs["duel:create"], async ({ genre = "animation" }) => {
      await available();
      return lobby(id, genre).id;
    }));
    socket.on("duel:invite", command(duelInputs["duel:invite"], ({ duelId, userId }) =>
      friends(userId, async () => {
        await (await store()).check(userId);
        const r = member(duelId);
        if (r.phase !== "lobby" || slots.has(userId)) throw new SocialError(409);
        r.players.push(userId);
        slots.set(userId, r);
        r.phase = "invited";
        publish(r);
        return r.id;
      })));
    socket.on("duel:accept", command(duelInputs["duel:accept"], async ({ duelId }) => {
      const r = member(duelId);
      if (r.players[1] !== id || r.phase === "cancelled") throw new SocialError(403);
      return friends(r.players[0], () => {
        if (r.phase !== "invited") throw new SocialError(409);
        return start(r, id);
      });
    }));
    socket.on("duel:queue", command(duelInputs["duel:queue"], async ({ genre: selection, mode = "friends" }) => {
      await available();
      const anyGenre = mode === "public" && !selection;
      const genre = selection ?? (anyGenre ? shuffled(QuizGenre.options)[0] : "animation");
      // Only scan earlier entries. Reserve both slots synchronously before awaiting Mongo.
      const candidates = [...slots.values()].filter(host => host.phase === "queued" &&
        host.mode === mode && (anyGenre || host.anyGenre || host.genre === genre) && host.players[0] !== id);
      const r = lobby(id, genre, mode, anyGenre);
      try {
        const model = await social();
        for (const host of mode === "public" ? shuffled(candidates) : candidates) {
          const peer = host.players[0];
          const match = await model.pair(id, peer, async key => {
            const allowed = mode === "public"
              ? !await model.friends.findOne({ ...key, status: "blocked" })
              : await model.accepted(key);
            if (!allowed || host.phase !== "queued" || r.phase !== "queued" ||
                host.starting || r.starting || !online(peer)) return;
            if (host.anyGenre && !anyGenre) host.genre = genre;
            return start(host, id, r);
          });
          if (match) return match;
        }
        return slots.get(id)?.id ?? r.id;
      } catch (error) {
        if (r.phase === "queued" && !r.starting) cancel(r);
        throw error;
      }
    }));
    socket.on("duel:answer", command(duelInputs["duel:answer"], ({ duelId, round, option }) => {
      const r = member(duelId);
      const left = r.deadline - Date.now();
      if (r.phase !== "playing" || r.round !== round || left <= 0 || r.points.has(id)) throw new SocialError(409);
      const correct = r.bank!.questions[round - 1].correctIndex === option;
      r.points.set(id, pointsFor(correct, left, timing.roundMs));
      if (r.points.size === 2) resolveRound(r);
      return r.id;
    }));
    socket.on("duel:forfeit", command(duelInputs["duel:forfeit"], ({ duelId }) => {
      const r = member(duelId);
      if (r.bank) finish(r, "forfeit", id);
      else if (r.phase !== "cancelled") cancel(r);
      return r.id;
    }));
    socket.on("duel:rematch", command(duelInputs["duel:rematch"], async ({ duelId }) => {
      const r = member(duelId);
      if (r.phase !== "finished") throw new SocialError(409);
      const peer = r.players.find(player => player !== id)!;
      return friends(peer, async () => {
        if (r.nextId) return r.nextId;
        await (await store()).check(id);
        if (slots.has(id) || slots.has(peer) || !rooms.has(r.id)) throw new SocialError(409);
        r.votes.add(id);
        if (r.votes.size < 2) return r.id;
        const next = lobby(id, r.genre);
        next.players.push(peer);
        slots.set(peer, next);
        return r.nextId = await start(next, peer);
      });
    }));
  }
  return { quota: async (id: string) => (await store()).quota(id), bind, inDuel, connected, disconnected, relationshipEnded, hasRoom: (id: string) => slots.has(id) };
}

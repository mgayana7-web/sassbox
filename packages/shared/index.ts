import { z } from "zod";

export const healthSchema = z.object({
  ok: z.boolean(),
  db: z.enum(["unconfigured", "up", "down"]),
});
export type Health = z.infer<typeof healthSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(12).max(128),
});
export const registerSchema = loginSchema.extend({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/),
});
export const userSchema = registerSchema.omit({ password: true }).extend({
  id: z.string().regex(/^[a-f0-9]{24}$/),
});
export type PublicUser = z.infer<typeof userSchema>;

export const userIdSchema = userSchema.shape.id;
export const friendTargetSchema = z.strictObject({ userId: userIdSchema });
export const dmBodySchema = z.strictObject({ text: z.string().trim().min(1).max(2000) });
export const dmSendSchema = dmBodySchema.extend({ recipientId: userIdSchema });
export const dmSchema = dmSendSchema.extend({
  id: userIdSchema, senderId: userIdSchema, createdAt: z.iso.datetime(),
});
export const dmPageSchema = z.object({
  cursor: userIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const presenceSchema = z.strictObject({ inDuel: z.boolean(), userId: userIdSchema, online: z.boolean() });
export type DirectMessage = z.infer<typeof dmSchema>;
export type DmResult = { ok: true; message: DirectMessage } | { ok: false; status: number };
export type ClientToServerEvents = DuelCommands & {
  "session:sync": (ack: (hasRoom: boolean) => void) => void;
  "dm:send": (input: z.infer<typeof dmSendSchema>, ack: (result: DmResult) => void) => void;

};
export type ServerToClientEvents = {
  "duel:state": (state: DuelState) => void;
  "duel:resolved": (result: { duelId: string; round: number; correctIndex: number; scores: number[]; banter: string }) => void;
  "duel:finished": (result: DuelResult) => void;
  "dm:receive": (message: DirectMessage) => void;
  "presence:update": (state: z.infer<typeof presenceSchema>) => void;
};

export const QuizGenre = z.enum([
  "animation", "bollywood", "hollywood", "general_current_affairs", "sitcoms",
  "slangs", "geography", "maths", "science", "animals",
]);
export type QuizGenre = z.infer<typeof QuizGenre>;
export type QuizQuota = {
  available: boolean; remaining: number; nextAvailableAt: string | null; serverNow: string;
};
export type Cooldown = {
  code: "QUIZ_COOLDOWN"; nextAvailableAt: string; retryAfterMs: number; serverNow: string;
};

export const triviaPreviewSchema = z.strictObject({
  prompt: z.string().trim().min(8).max(220),
  options: z.array(z.string().trim().min(1).max(80)).length(4),
  difficulty: z.enum(["moderate", "hard"]),
});

export const duelRef = z.strictObject({ duelId: userIdSchema });
export const duelInputs = {
  "duel:create": z.strictObject({ genre: QuizGenre.optional() }),
  "duel:queue": z.strictObject({ genre: QuizGenre.optional(), mode: z.enum(["friends", "public"]).optional() }),
  "duel:invite": duelRef.extend({ userId: userIdSchema }),
  "duel:accept": duelRef,
  "duel:answer": duelRef.extend({
    round: z.number().int().positive(), option: z.number().int().min(0).max(3),
  }),
  "duel:forfeit": duelRef,
  "duel:rematch": duelRef,
};
export type DuelAck = { ok: true; duelId: string } | ({ ok: false; status: number } & Partial<Cooldown>);
type DuelCommands = {
  [K in keyof typeof duelInputs]: (input: z.infer<typeof duelInputs[K]>, ack: (result: DuelAck) => void) => void;
};
export type DuelState = {
  duelId: string;
  genre: QuizGenre;
  mode: "friends" | "public";
  players: string[];
  anyGenre?: boolean;
  phase: "lobby" | "queued" | "invited" | "playing" | "paused" | "cancelled";
  scores: number[];
  deadline: number;
  serverTime: number;
  submitted: boolean;
  round: number;
  question?: z.infer<typeof triviaPreviewSchema>;
};
export type DuelResult = {
  duelId: string;
  genre: QuizGenre;
  mode: "friends" | "public";
  players: string[];
  scores: number[];
  winner: string | null;
  reason: "complete" | "forfeit" | "timeout";
  ratings: number[];
};

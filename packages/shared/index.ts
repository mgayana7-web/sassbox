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
export const presenceInputSchema = z.strictObject({ inDuel: z.boolean() });
export const presenceSchema = presenceInputSchema.extend({ userId: userIdSchema, online: z.boolean() });
export type DirectMessage = z.infer<typeof dmSchema>;
export type DmResult = { ok: true; message: DirectMessage } | { ok: false; status: number };
export type ClientToServerEvents = {
  "dm:send": (input: z.infer<typeof dmSendSchema>, ack: (result: DmResult) => void) => void;
  "presence:update": (input: z.infer<typeof presenceInputSchema>) => void;
};
export type ServerToClientEvents = {
  "dm:receive": (message: DirectMessage) => void;
  "presence:update": (state: z.infer<typeof presenceSchema>) => void;
};

export const triviaPreviewSchema = z.strictObject({
  prompt: z.string().trim().min(8).max(220),
  options: z.array(z.string().trim().min(1).max(80)).length(4),
  difficulty: z.enum(["easy", "medium", "hard"]),
});

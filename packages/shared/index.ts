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

// No application events in Phase 1.
export type ClientToServerEvents = {};
export type ServerToClientEvents = {};

import { z } from "zod";

export const healthSchema = z.object({
  ok: z.boolean(),
  db: z.enum(["unconfigured", "up", "down"]),
});
export type Health = z.infer<typeof healthSchema>;

// No application events in Phase 1.
export type ClientToServerEvents = {};
export type ServerToClientEvents = {};

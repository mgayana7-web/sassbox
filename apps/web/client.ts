/// <reference types="vite/client" />
import { io, type Socket } from "socket.io-client";
import type {
  PublicUser,
  ClientToServerEvents,
  ServerToClientEvents,
  DirectMessage,
  DuelResult,
  DuelState,
} from "@sassbox/shared";

export type Session = { user: PublicUser; accessToken: string };
export type Friend = { userId: string; username: string; online: boolean; inDuel: boolean };
export type Contact = Pick<Friend, "userId" | "username"> & { kind: "sent" | "received" | "blocked" };
export type Match = {
  genre: DuelResult["genre"];
  mode: DuelResult["mode"];
  duelId: string;
  opponent: string;
  rating: number;
  delta: number;
  score: number;
  against: number;
  finishedAt: string;
  outcome: "Win" | "Loss" | "Draw";
  reason: DuelResult["reason"];
};
export type History = { matches: Match[]; rating: number };
export type Fixture = {
  session: Session;
  friends: Friend[];
  history: History;
  messages: DirectMessage[];
  game?: DuelState;
  result?: DuelResult;
  locked?: boolean;
  dm?: string;
};
export type Live = Socket<ServerToClientEvents, ClientToServerEvents>;

const base = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:4000" : location.origin)
).replace(/\/$/, "");
export const connect = (token: string): Live =>
  io(base, {
    auth: { token },
    autoConnect: false,
    ackTimeout: 6000,
    transports: ["websocket"],
  });

export function failure(status: number) {
  return (
    (
      {
        400: "Check the details and try again.",
        401: "Sign in again to continue.",
        403: "This action is unavailable. Check your friendship status.",
        404: "No player found with that username.",
        409: "That action is no longer available.",
        429: "Too many attempts. Please wait a minute.",
      } as Record<number, string>
    )[status] || "Can't reach the box office. Please retry."
  );
}

let current: Session | null = null;
let renewing: Promise<Session> | undefined;
export function setSession(value: Session | null) {
  current = value;
  window.dispatchEvent(new CustomEvent("session", { detail: value }));
}

async function post(path: string, body?: object) {
  const res = await fetch(base + "/auth/" + path, {
    method: "POST",
    credentials: "include",
    signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  }).catch(() => {
    throw Error(
      import.meta.env.DEV
        ? "Cannot reach the API at " + base + ". Run npm run backend from the project root, then retry."
        : "Cannot reach SassBox. Check your connection and try again.",
    );
  });
  if (!res.ok) {
    if (path === "register" && res.status === 422) throw Error("Code invalid or expired. Try again or request a new code.");
    if (path === "register" && res.status === 503) throw Error("Registration unavailable. Check email delivery settings or try again later.");
    if (path === "refresh" && res.status === 401) setSession(null);
    throw Error(
      res.status === 409
        ? "Email or username unavailable."
        : path === "login" && res.status === 401
          ? "Email or password didn't match."
          : failure(res.status),
    );
  }
  if (path === "logout" || (path === "register" && res.status === 202)) return;
  const session: Session = await res.json();
  setSession(session);
  return session;
}

// Serialize cookie rotation across tabs where Web Locks are available.
async function exclusive<T>(action: () => Promise<T>): Promise<T> {
  return navigator.locks ? await navigator.locks.request("sassbox-session", action) : action();
}
export const signIn = (mode: "login" | "register", data: object) => exclusive(() => post(mode, data));
export async function logout() {
  await exclusive(() => post("logout"));
  setSession(null);
}
export function refresh() {
  return (renewing ??= exclusive(async () => (await post("refresh"))!).finally(() => {
    renewing = undefined;
  }));
}

export async function api<T>(path: string, body?: object, retry = true): Promise<T> {
  const session = current;
  if (!session) throw Error(failure(401));
  const res = await fetch(base + (path === "quota" ? "/api/duel/quota" : "/api/social/" + path), {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + session.accessToken, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  if (res.status === 401 && retry) {
    if (current === session) await refresh();
    if (current?.user.id === session.user.id) return api(path, body, false);
  }
  if (!res.ok) throw Error(failure(res.status));
  return res.status === 204 ? (undefined as T) : res.json();
}

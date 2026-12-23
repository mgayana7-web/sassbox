import { useEffect, useMemo, useRef, useState } from "react";
import type { DirectMessage, DuelAck, DuelResult, DuelState, ServerToClientEvents } from "@sassbox/shared";
import {
  api,
  connect,
  failure,
  refresh,
  type Session,
  type Fixture,
  type History,
  type Friend,
  type Contact,
} from "./client";

type Review = Pick<Parameters<ServerToClientEvents["duel:resolved"]>[0], "duelId" | "round" | "banter"> & {
  answer?: string;
};
export function useStage(session: Session, demo?: Fixture) {
  const [friends, setFriends] = useState<Friend[]>(demo?.friends ?? []);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [history, setHistory] = useState<History>(demo?.history ?? { matches: [], rating: 1200 });
  const [game, setGame] = useState<DuelState | undefined>(demo?.game);
  const [result, setResult] = useState<DuelResult | undefined>(demo?.result);
  const [review, critique] = useState<Review>();
  const [notice, say] = useState("");
  const [dm, open] = useState<string | undefined>(demo?.dm);
  const [unread, mark] = useState<string[]>([]);
  const [connected, online] = useState(!!demo);
  const [waiting, vote] = useState(false);
  const [messages, add] = useState<DirectMessage[]>(demo?.messages ?? []);
  const live = useMemo(() => (demo ? null : connect(session.accessToken)), [session, demo]);
  const last = useRef(game);
  const error = (e: unknown) => say(e instanceof Error ? e.message : failure(503));

  async function roster() {
    if (demo) return;
    const [list, requests] = await Promise.all([
      api<{ friends: Friend[] }>("friends"),
      api<{ contacts: Contact[] }>("contacts"),
    ]);
    setFriends(list.friends);
    setContacts(requests.contacts);
  }
  function records() {
    if (!demo) void api<History>("history").then(setHistory).catch(error);
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => say(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!live) return;
    let stopped = false;
    function renew() {
      void refresh().catch((e) => {
        if (stopped) return;
        error(e);
        clearTimeout(renewal);
        renewal = setTimeout(renew, 10000);
      });
    }
    let renewal = setTimeout(renew, 14 * 60000);
    const poll = setInterval(() => {
      if (!document.hidden) void roster().catch(error);
    }, 15000);
    live.on("connect", () => {
      online(true);
      const previous = last.current;
      if (previous) {
        // The server may have settled a forfeit or closed the lobby while this tab was away.
        void live
          .emitWithAck("session:sync")
          .then((hasRoom) => {
            if (!hasRoom && last.current === previous) {
              last.current = undefined;
              setGame(undefined);
              say("Your lobby closed while offline. Check History for completed duels.");
            }
          })
          .catch(error);
      }
      void roster().catch(error);
      records();
    });
    live.on("connect_error", (e) => {
      if (e.message === "Unauthorized") renew();
      else say("Reconnecting to the lobby…");
    });
    live.on("disconnect", (reason) => {
      online(false);
      if (reason === "io server disconnect") renew();
    });
    live.on("presence:update", (state) => {
      setFriends((list) => list.map((f) => (f.userId === state.userId ? { ...f, ...state } : f)));
    });
    live.on("dm:receive", (msg) => {
      add((list) => [...list, msg]);
      mark((ids) => [...new Set([...ids, msg.senderId])]);
    });
    live.on("duel:state", (state) => {
      const previous = last.current;
      if (previous?.duelId !== state.duelId) {
        critique(undefined);
        vote(false);
      }
      setResult(undefined);
      open(undefined);
      // Convert absolute server timestamps to this device's clock.
      const adjusted = { ...state, deadline: Date.now() + state.deadline - state.serverTime };
      last.current = state.phase === "cancelled" ? undefined : adjusted;
      setGame(last.current);
      if (state.phase === "cancelled") say("Lobby closed.");
    });
    live.on("duel:resolved", (data) => {
      const current = last.current;
      if (current?.duelId !== data.duelId || current.round !== data.round) return;
      const { duelId, round, banter } = data;
      critique({ duelId, round, banter, answer: current.question?.options[data.correctIndex] });
    });
    live.on("duel:finished", (data) => {
      last.current = undefined;
      setGame(undefined);
      setResult(data);
      records();
    });
    live.connect();
    return () => {
      stopped = true;
      clearTimeout(renewal);
      clearInterval(poll);
      live.removeAllListeners();
      live.disconnect();
    };
  }, [live]);

  useEffect(() => {
    if (dm && unread.includes(dm)) mark((ids) => ids.filter((id) => id !== dm));
  }, [dm, unread]);

  async function change(action: string, userId: string) {
    if (demo) return say("Friend controls are read-only in preview.");
    try {
      await api(action, action === "request" ? { username: userId.trim() } : { userId });
      await roster();
      if (action === "request") say("Friend request sent.");
    } catch (e) {
      error(e);
    }
  }
  async function command(run: (socket: NonNullable<typeof live>) => Promise<DuelAck>) {
    if (!live) return say("Use the preview links to change scenes.");
    if (!live.connected) return say("Waiting for a connection…");
    try {
      const reply = await run(live);
      if (!reply.ok) throw Error(failure(reply.status));
      return reply.duelId;
    } catch (e) {
      error(e);
    }
  }
  async function invite(userId: string) {
    const duelId = await command((s) => s.emitWithAck("duel:create", {}));
    if (duelId) await command((s) => s.emitWithAck("duel:invite", { userId, duelId }));
  }

  return {
    friends,
    contacts,
    history,
    game,
    result,
    review,
    notice,
    say,
    error,
    dm,
    open,
    connected,
    unread,
    messages,
    add,
    live,
    waiting,
    vote,
    roster,
    records,
    change,
    command,
    invite,
    setResult,
  };
}
export type Stage = ReturnType<typeof useStage>;

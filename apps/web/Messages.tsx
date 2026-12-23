import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, Send, X } from "lucide-react";
import type { DirectMessage } from "@sassbox/shared";
import { api, failure, type Friend } from "./client";
import { Avatar } from "./ui";
import type { Stage } from "./useStage";

export function Messages({ peer, stage }: { peer: Friend; stage: Stage }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [cursor, next] = useState<string | null>(null);
  const [draft, write] = useState("");
  const [busy, loading] = useState(false);
  const [sending, send] = useState(false);
  const id = peer.userId;
  const messages = [
    ...new Map(
      stage.messages.filter((m) => [m.senderId, m.recipientId].includes(id)).map((m) => [m.id, m]),
    ).values(),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  async function history(before?: string) {
    if (!stage.live) return;
    loading(true);
    try {
      const data = await api<{ messages: DirectMessage[]; nextCursor: string | null }>(
        "dm/" + id + (before ? "?cursor=" + before : ""),
      );
      const height = list.current?.scrollHeight ?? 0;
      stage.add((rows) => [...data.messages, ...rows]);
      next(data.nextCursor);
      requestAnimationFrame(() => {
        if (list.current) list.current.scrollTop = list.current.scrollHeight - (before ? height : 0);
      });
    } catch (e) {
      stage.error(e);
    } finally {
      loading(false);
    }
  }
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (stage.connected) void history();
  }, [stage.connected]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages.at(-1)?.id]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    send(true);
    try {
      if (stage.live) {
        const reply = await stage.live.emitWithAck("dm:send", { recipientId: id, text });
        if (!reply.ok) throw Error(failure(reply.status));
        stage.add((rows) => [...rows, reply.message]);
      } else {
        stage.add((rows) => [
          ...rows,
          {
            id: String(Date.now()),
            recipientId: id,
            senderId: "me",
            text,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
      write("");
    } catch (e) {
      stage.error(e);
    } finally {
      send(false);
    }
  }
  return (
    <dialog
      className="drawer"
      ref={dialog}
      aria-label={"Chat with " + peer.username}
      onClose={() => stage.open(undefined)}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current?.close();
      }}
    >
      <section>
        <div className="row">
          <Avatar friend={peer} />
          <div className="grow">
            <b>{peer.username}</b>
            <small>{peer.inDuel ? "In duel" : peer.online ? "Online" : "Offline"}</small>
          </div>
          <button aria-label="Close chat" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <div className="messages" ref={list}>
          {cursor && (
            <button className="link" disabled={busy} onClick={() => void history(cursor)}>
              <ArrowUp />
              Older messages
            </button>
          )}
          {!messages.length && !busy && <p>Send the first message.</p>}
          {messages.map((m) => (
            <div className={m.senderId === id ? "bubble" : "bubble mine"} key={m.id}>
              {m.text}
              <small>
                {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </small>
            </div>
          ))}
        </div>
        {stage.notice && <div role="alert">{stage.notice}</div>}
        <form className="row" onSubmit={submit}>
          <input
            placeholder="Write a message"
            aria-label="Message"
            maxLength={2000}
            value={draft}
            disabled={sending}
            onChange={(e) => write(e.target.value)}
          />
          <button
            className="primary"
            aria-label="Send"
            disabled={!draft.trim() || sending || !stage.connected}
          >
            <Send />
          </button>
        </form>
      </section>
    </dialog>
  );
}

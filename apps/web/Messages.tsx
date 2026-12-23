import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Send, X } from "lucide-react";
import type { DirectMessage } from "@sassbox/shared";
import { api, failure, type Friend } from "./client";
import { Avatar } from "./ui";
import type { Stage } from "./useStage";

export function Messages({ peer, stage }: { peer: Friend; stage: Stage }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);
  const nearEnd = useRef(true);
  const [behind, showLatest] = useState(false);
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
      const view = list.current;
      if (!view) return;
      if (before) anchor.current = view.scrollHeight - view.scrollTop;
      stage.add((rows) => [...data.messages, ...rows]);
      next(data.nextCursor);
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
  const newest = messages.at(-1);
  useLayoutEffect(() => {
    const view = list.current;
    if (view && anchor.current !== null) {
      view.scrollTop = view.scrollHeight - anchor.current;
      anchor.current = null;
    }
  }, [cursor, messages[0]?.id]);
  function latest() {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    nearEnd.current = true;
    showLatest(false);
  }
  useLayoutEffect(() => {
    if (nearEnd.current || newest?.senderId !== id) latest();
    else showLatest(true);
  }, [newest?.id]);

  function grouped(a?: DirectMessage, b?: DirectMessage) {
    if (!a || !b || a.senderId !== b.senderId) return false;
    const first = new Date(a.createdAt);
    const second = new Date(b.createdAt);
    return +second - +first < 5 * 60000 && first.toDateString() === second.toDateString();
  }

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
        <div
          className="messages"
          ref={list}
          onScroll={(e) => {
            const view = e.currentTarget;
            nearEnd.current = view.scrollHeight - view.clientHeight - view.scrollTop < 48;
            if (nearEnd.current) showLatest(false);
          }}
        >
          {cursor && (
            <button className="link" disabled={busy} onClick={() => void history(cursor)}>
              <ArrowUp />
              Older messages
            </button>
          )}
          {!messages.length && !busy && <p>Send the first message.</p>}
          {messages.map((m, i) => {
            const date = new Date(m.createdAt);
            const day = !i || date.toDateString() !== new Date(messages[i - 1].createdAt).toDateString();
            const mine = m.senderId !== id;
            return (
              <div key={m.id}>
                {day && (
                  <small className="day">
                    {date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                  </small>
                )}
                <div
                  className={
                    "bubble" + (mine ? " mine" : "") + (grouped(messages[i - 1], m) ? " follow" : "")
                  }
                >
                  {m.text}
                </div>
                {!grouped(m, messages[i + 1]) && (
                  <time className={mine ? "mine" : ""} dateTime={m.createdAt}>
                    {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </time>
                )}
              </div>
            );
          })}
        </div>
        {behind && (
          <button className="latest" onClick={latest}>
            <ArrowDown />
            New messages
          </button>
        )}
        {stage.notice && <div role="alert">{stage.notice}</div>}
        <form className="row composer" onSubmit={submit}>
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

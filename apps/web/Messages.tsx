import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Send,
  X,
  Smile,
  Heart,
  Reply,
  Swords,
  PawPrint,
  Orbit,
  Sparkles,
  Flower2,
  Feather,
  Bird,
  Bubbles,
  Zap,
  MapPin,
  Gem,
} from "lucide-react";
import type { DirectMessage } from "@sassbox/shared";
import { api, failure, type Friend } from "./client";
import { Actors } from "./themes/Actors";
import { SoundButton } from "./themes/World";
import { useTour } from "./themes/tour";
import { Media, Picker, type Attachment } from "./ChatMedia";
import "./chat.css";
import { Avatar } from "./ui";
import type { Stage } from "./useStage";

type PreviewMessage = DirectMessage & { attachment?: Attachment; quote?: string };

export function Messages({ peer, stage }: { peer: Friend; stage: Stage }) {
  const { genre } = stage;
  const tour = useTour();
  const mock = import.meta.env.DEV && !stage.live;
  const [picker, pick] = useState(false);
  const [quote, replyTo] = useState("");
  const [hearts, react] = useState<string[]>([]);
  const [effect, flash] = useState(0);
  const [typing, type] = useState(false);
  const [seen, read] = useState(false);
  const [invitation, respond] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const Symbol = {
    animals: PawPrint,
    science: Orbit,
    animation: Sparkles,
    bollywood: Flower2,
    hollywood: Feather,
    general_current_affairs: Bird,
    sitcoms: Bubbles,
    slangs: Zap,
    geography: MapPin,
    maths: Gem,
  }[genre];
  const dialog = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  function dismiss() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) dialog.current?.close();
    else setClosing(true);
  }
  useEffect(() => {
    if (!closing) return;
    const fallback = setTimeout(() => dialog.current?.close(), 300);
    return () => clearTimeout(fallback);
  }, [closing]);
  const list = useRef<HTMLDivElement>(null);
  const anchor = useRef<number | null>(null);
  const nearEnd = useRef(true);
  const [behind, showLatest] = useState(false);
  const [cursor, next] = useState<string | null>(null);
  const [draft, write] = useState("");
  const [busy, loading] = useState(false);
  const [sending, send] = useState(false);
  const id = peer.userId;
  const messages: PreviewMessage[] = [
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
  }, [newest?.id, typing, picker]);

  function grouped(a?: DirectMessage, b?: DirectMessage) {
    if (!a || !b || a.senderId !== b.senderId) return false;
    const first = new Date(a.createdAt);
    const second = new Date(b.createdAt);
    return +second - +first < 5 * 60000 && first.toDateString() === second.toDateString();
  }

  useEffect(() => {
    if (!mock || !effect) return;
    read(false);
    type(false);
    const ack = setTimeout(() => {
      read(true);
      type(true);
    }, 600);
    const end = setTimeout(() => type(false), 3200);
    return () => {
      clearTimeout(ack);
      clearTimeout(end);
    };
  }, [effect, mock]);

  function sent() {
    flash((n) => n + 1);
    tour.chime("message");
    replyTo("");
  }
  function preview(text: string, attachment?: Attachment) {
    if (!mock) return;
    const message: PreviewMessage = {
      id: crypto.randomUUID(),
      recipientId: id,
      senderId: "me",
      text,
      attachment,
      quote,
      createdAt: new Date().toISOString(),
    };
    stage.add((rows) => [...rows, message]);
    sent();
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    send(true);
    try {
      if (stage.live) {
        const body = quote ? "> " + quote + "\n" + text : text;
        if (body.length > 2000) throw Error("Shorten your reply to fit 2,000 characters.");
        const reply = await stage.live.emitWithAck("dm:send", { recipientId: id, text: body });
        if (!reply.ok) throw Error(failure(reply.status));
        stage.add((rows) => [...rows, reply.message]);
        sent();
      } else preview(text);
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
      data-world={genre}
      data-still={tour.paused || tour.hidden || tour.posterOnly}
      onKeyDown={(e) => {
        if (e.key === "Escape" && picker) {
          e.preventDefault();
          pick(false);
          field.current?.focus();
        }
      }}
      ref={dialog}
      data-closing={closing}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onAnimationEnd={(event) => {
        if (event.animationName === "slide-out") dialog.current?.close();
      }}
      aria-label={"Chat with " + peer.username}
      onClose={() => stage.open(undefined)}
      onClick={(e) => {
        if (e.target === dialog.current) dismiss();
      }}
    >
      <section>
        <div className="wall" aria-hidden="true">
          <Actors genre={genre} wallpaper />
        </div>
        <div className="row chat-head">
          <Avatar friend={peer} />
          <div className="grow">
            <b>{peer.username}</b>
            <small>{peer.inDuel ? "In duel" : peer.online ? "Online" : "Offline"}</small>
          </div>
          <SoundButton />
          <button
            aria-label="Challenge to duel"
            title="Challenge to duel"
            disabled={!stage.connected || stage.quota !== 0 || !!stage.game || !peer.online || peer.inDuel}
            onClick={() =>
              mock
                ? preview("Duel invitation", { kind: "invite", genre, name: "Duel" })
                : void stage.invite(id)
            }
          >
            <Swords />
          </button>
          <button aria-label="Close chat" onClick={dismiss}>
            <X />
          </button>
        </div>
        {mock && <small className="local-note">Local preview · Messages and receipts are simulated</small>}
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
          {mock && (
            <div className="bubble challenge">
              <Media item={{ kind: "invite", genre, name: "Duel" }} />
              {invitation ? (
                <small>{invitation} · Preview only</small>
              ) : (
                <>
                  <button onClick={() => respond("Accepted")}>Accept</button>
                  <button onClick={() => respond("Declined")}>Decline</button>
                </>
              )}
            </div>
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
                  {mock && m.quote && <blockquote>{m.quote}</blockquote>}
                  {mock && m.attachment ? <Media item={m.attachment} /> : m.text}
                  {hearts.includes(m.id) && (
                    <span className="liked" aria-label="Heart">
                      {" "}
                      ♥
                    </span>
                  )}
                </div>
                <div className={"message-tools" + (mine ? " own" : "")}>
                  <button
                    aria-label={"Reply to " + m.text.slice(0, 32)}
                    onClick={() => {
                      replyTo(m.text.slice(0, 120));
                      pick(false);
                      field.current?.focus();
                    }}
                  >
                    <Reply />
                  </button>
                  {mock && (
                    <button
                      aria-label={"Heart " + m.text.slice(0, 32)}
                      aria-pressed={hearts.includes(m.id)}
                      onClick={() =>
                        react((ids) =>
                          ids.includes(m.id) ? ids.filter((key) => key !== m.id) : [...ids, m.id],
                        )
                      }
                    >
                      <Heart />
                    </button>
                  )}
                  {!grouped(m, messages[i + 1]) && (
                    <time className={mine ? "mine" : ""} dateTime={m.createdAt}>
                      {date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      {mine && (mock && seen ? " · Seen" : " · Sent")}
                    </time>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {effect > 0 && !tour.posterOnly && (
          <div className="send-fx" key={effect} aria-hidden="true">
            <Symbol />
            <Symbol />
            <Symbol />
          </div>
        )}
        {typing && (
          <small className="typing" role="status">
            <Symbol /> {peer.username} is typing…
          </small>
        )}
        {behind && (
          <button className="latest" onClick={latest}>
            <ArrowDown />
            New messages
          </button>
        )}
        {stage.notice && <div role="alert">{stage.notice}</div>}
        {quote && (
          <div className="quoted row">
            <Reply />
            <small className="grow">{quote}</small>
            <button aria-label="Cancel reply" onClick={() => replyTo("")}>
              <X />
            </button>
          </div>
        )}
        {mock && picker && (
          <Picker
            genre={genre}
            close={() => {
              pick(false);
              field.current?.focus();
            }}
            send={(item) => preview(item.name, item)}
          />
        )}
        <form className="row composer" onSubmit={submit}>
          {mock && (
            <button
              type="button"
              aria-label="GIFs and stickers"
              aria-expanded={picker}
              onClick={() => pick(!picker)}
            >
              <Smile />
            </button>
          )}
          <input
            ref={field}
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

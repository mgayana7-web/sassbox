import { useLayoutEffect, useState } from "react";
import {
  ChevronRight,
  History as Clock,
  House as Home,
  LogOut,
  WifiOff,
  MessageCircle,
  Plus,
  RefreshCw,
  Swords,
  Trophy,
  Users,
  X,
  UserPlus,
  Timer,
  Layers,
  Ban,
  UserMinus,
} from "lucide-react";
import { type Fixture, type Session, logout, type Match } from "./client";
import { Brand, Avatar } from "./ui";
import { type Stage, useStage } from "./useStage";
import { Messages } from "./Messages";
import { Arena } from "./Arena";
import { Backdrop, Count } from "./Motion";

const pages = { Lobby: Home, Friends: Users, History: Clock };
type Page = keyof typeof pages;
const signed = (n: number) => (n > 0 ? "+" + n : n);

function Results({ rows }: { rows: Match[] }) {
  return (
    <div className="results">
      {rows.length ? (
        rows.map((match) => (
          <div className="row" key={match.duelId}>
            <span className={"outcome " + match.outcome}>{match.outcome}</span>
            <div className="grow">
              <b>vs {match.opponent}</b>
              <small>
                {new Date(match.finishedAt).toLocaleDateString(undefined, {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
                {match.reason !== "complete" && " · " + match.reason}
              </small>
            </div>
            <b>
              {match.score} <span className="dim">–</span> {match.against}
            </b>
            <span className="rating">
              <span className={"delta " + (match.delta > 0 ? "positive" : match.delta < 0 ? "negative" : "")}>
                {signed(match.delta)}
              </span>{" "}
              <small>{match.rating} Elo</small>
            </span>
          </div>
        ))
      ) : (
        <p className="empty">Your first result will appear here after a duel.</p>
      )}
    </div>
  );
}

function Friends({ stage, full, manage }: { stage: Stage; full: boolean; manage: () => void }) {
  const [username, type] = useState("");
  const sorted = [...stage.friends].sort((a, b) => Number(b.online) - Number(a.online));
  return (
    <section className={"panel friends" + (full ? " manage" : "")}>
      <div className="row">
        <h2 className="grow">
          Friends <small>{sorted.filter((f) => f.online).length} online</small>
        </h2>
        {full ? (
          <button aria-label="Refresh friends" onClick={() => void stage.roster().catch(stage.error)}>
            <RefreshCw />
          </button>
        ) : (
          <button className="link" onClick={manage}>
            <UserPlus />
            Add friend
          </button>
        )}
      </div>
      {full && (
        <>
          <form
            className="row add"
            onSubmit={(e) => {
              e.preventDefault();
              void stage.change("request", username);
              type("");
            }}
          >
            <input
              placeholder="Enter a username"
              aria-label="Friend username"
              required
              maxLength={30}
              value={username}
              onChange={(e) => type(e.target.value)}
            />
            <button className="primary" disabled={!username.trim()}>
              <Plus />
              Request
            </button>
          </form>
          {stage.contacts.map((c) => (
            <div className="row person" key={c.userId}>
              <div className="grow">
                <b>{c.username}</b>
                <small>
                  {c.kind === "sent" ? "Request sent" : c.kind === "blocked" ? "Blocked" : "Friend request"}
                </small>
              </div>
              {c.kind === "received" && (
                <>
                  <button className="gold" onClick={() => void stage.change("accept", c.userId)}>
                    Accept
                  </button>
                  <button onClick={() => void stage.change("decline", c.userId)}>Decline</button>
                </>
              )}
              {c.kind === "blocked" && (
                <button onClick={() => void stage.change("unblock", c.userId)}>Unblock</button>
              )}
            </div>
          ))}
        </>
      )}
      {!sorted.length && (
        <div className="empty">
          Add a friend by username to start your first duel.
          {!full && (
            <button className="link" onClick={manage}>
              Find friends <ChevronRight />
            </button>
          )}
        </div>
      )}
      {sorted.map((f) => (
        <div className="row person" key={f.userId}>
          <Avatar friend={f} />
          <div className="grow">
            <b>{f.username}</b>
            <small className={f.inDuel ? "amber" : f.online ? "positive" : ""}>
              {f.inDuel ? "In duel" : f.online ? "Online" : "Offline"}
            </small>
          </div>
          <button
            className={stage.unread.includes(f.userId) ? "new" : ""}
            title="Message"
            aria-label={"Message " + f.username}
            onClick={() => stage.open(f.userId)}
          >
            <MessageCircle />
          </button>
          <button
            title="Invite to duel"
            aria-label={"Invite " + f.username}
            className="gold"
            disabled={!stage.connected || !!stage.game || f.inDuel || !f.online}
            onClick={() => void stage.invite(f.userId)}
          >
            <Swords />
          </button>
          {full && (
            <>
              <button
                title="Remove friend"
                aria-label={"Remove " + f.username}
                onClick={() => {
                  if (confirm("Remove " + f.username + "?")) void stage.change("remove", f.userId);
                }}
              >
                <UserMinus />
              </button>
              <button
                className="danger"
                title="Block"
                aria-label={"Block " + f.username}
                onClick={() => {
                  if (confirm("Block " + f.username + "? This ends your friendship."))
                    void stage.change("block", f.userId);
                }}
              >
                <Ban />
              </button>
            </>
          )}
        </div>
      ))}
    </section>
  );
}

export function House({ session, demo }: { session: Session; demo?: Fixture }) {
  const stage = useStage(session, demo);
  const [page, go] = useState<Page>("Lobby");
  const { game, result, history, friends } = stage;
  const peer = friends.find((f) => f.userId === stage.dm);
  const arena = result || game?.phase === "playing" || game?.phase === "paused";
  const opponent = friends.find((f) => (game ?? result)?.players.includes(f.userId))?.username ?? "Opponent";
  const scene = result ? "summary" : arena ? "arena" : page;
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [scene]);
  const incoming = game?.phase === "invited" && game.players[1] === session.user.id;
  const manage = () => {
    go("Friends");
    void stage.roster().catch(stage.error);
  };
  function nav(to: Page) {
    if (to === "Friends") manage();
    else {
      go(to);
      stage.records();
    }
  }
  return (
    <div className={"house" + (arena ? " onstage" : "")}>
      <Backdrop />
      <header>
        <div className="wrap row">
          <Brand />
          {!arena && (
            <nav>
              {(Object.keys(pages) as Page[]).map((name) => {
                const Icon = pages[name];
                return (
                  <button
                    key={name}
                    aria-current={name === page ? "page" : undefined}
                    onClick={() => nav(name)}
                    className={
                      (name === page ? "selected " : "") +
                      (name === "Friends" &&
                      (stage.unread.length || stage.contacts.some((c) => c.kind === "received"))
                        ? "new"
                        : "")
                    }
                  >
                    <Icon />
                    {name}
                  </button>
                );
              })}
            </nav>
          )}
          <div className="profile row">
            <div>
              <b>{session.user.username}</b>
              <small>
                <Trophy />
                <Count value={history.rating} /> Elo
              </small>
            </div>
            {!game && (
              <button
                aria-label="Sign out"
                title="Sign out"
                onClick={() => (demo ? location.assign("/") : void logout().catch(stage.error))}
              >
                <LogOut />
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap scene" key={scene}>
        {!stage.connected && (
          <div className="banner reconnect" role="status">
            <WifiOff />
            <span>Reconnecting… {game && "Your place is held for up to 20 seconds."}</span>
          </div>
        )}
        {game && !arena && (
          <div className="banner row" role="status">
            <span className="grow">
              {incoming
                ? opponent + " invited you to a duel"
                : game.phase === "queued"
                  ? "Waiting for a friend to join the queue…"
                  : game.phase === "invited"
                    ? "Waiting for " + opponent + "…"
                    : "Opening the lobby…"}
            </span>
            {incoming && (
              <button
                className="primary"
                onClick={() =>
                  void stage.command((s) => s.emitWithAck("duel:accept", { duelId: game.duelId }))
                }
              >
                Accept
              </button>
            )}
            <button
              onClick={() =>
                void stage.command((s) => s.emitWithAck("duel:forfeit", { duelId: game.duelId }))
              }
            >
              {incoming ? "Decline" : "Cancel"}
            </button>
          </div>
        )}
        {arena ? (
          <Arena
            stage={stage}
            player={session.user}
            opponent={opponent}
            back={() => {
              stage.setResult(undefined);
              go("Lobby");
            }}
          />
        ) : page === "Lobby" ? (
          <>
            <section className="hero">
              <Backdrop scenic />
              <div className="marquee">
                <div className="eyebrow">✦ &nbsp; Now playing</div>
                <small className={!stage.connected || game ? "waiting" : ""}>
                  {!stage.connected
                    ? "Connecting"
                    : game?.phase === "queued"
                      ? "In queue"
                      : game
                        ? "Invite pending"
                        : "Lobby open"}
                </small>
              </div>
              <h1>
                Animation <em>Duel</em>
              </h1>
              <p>Animated film trivia for two. Bragging rights for one.</p>
              <div className="row rules">
                <span>
                  <Users />1 vs 1
                </span>
                <span>
                  <Layers />5 rounds
                </span>
                <span>
                  <Timer />
                  15s each
                </span>
              </div>
              <button
                className="primary"
                disabled={!!game || !stage.connected}
                onClick={() => void stage.command((s) => s.emitWithAck("duel:queue", {}))}
              >
                <Swords />
                {game?.phase === "queued" ? "In the queue" : "Join friends’ queue"}
              </button>
            </section>
            <div className="columns">
              <Friends stage={stage} full={false} manage={manage} />
              <section className="panel">
                <div className="row">
                  <h2 className="grow">Recent duels</h2>
                  <button className="link" onClick={() => nav("History")}>
                    View all <ChevronRight />
                  </button>
                </div>
                <Results rows={history.matches.slice(0, 4)} />
              </section>
            </div>
          </>
        ) : (
          <div className="narrow">
            {page === "Friends" ? (
              <Friends stage={stage} full manage={manage} />
            ) : (
              <section className="panel">
                <div className="row">
                  <h2 className="grow">Match history</h2>
                  <strong className="gold">
                    <Count value={history.rating} /> Elo
                  </strong>
                </div>
                <p>Up to 50 recent duels</p>
                <Results rows={history.matches} />
              </section>
            )}
          </div>
        )}
      </main>
      {peer && <Messages key={peer.userId} peer={peer} stage={stage} />}
      {stage.notice && !peer && (
        <div className="toast row" role="status">
          {stage.notice}
          <button onClick={() => stage.say("")} aria-label="Dismiss">
            <X />
          </button>
        </div>
      )}
    </div>
  );
}

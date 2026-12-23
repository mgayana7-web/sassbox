import { useEffect, useState } from "react";
import { Flag, RotateCw, Trophy } from "lucide-react";
import type { PublicUser } from "@sassbox/shared";
import type { Stage } from "./useStage";

export function Arena({
  stage,
  player,
  opponent,
  back,
}: {
  stage: Stage;
  player: PublicUser;
  opponent: string;
  back: () => void;
}) {
  const { game, result, review, connected } = stage;
  const [now, tick] = useState(Date.now);
  const [choice, choose] = useState<{ key: string; option: number }>();
  useEffect(() => {
    if (!game) return;
    const timer = setInterval(() => tick(Date.now()), 100);
    return () => clearInterval(timer);
  }, [game]);
  const match = result ?? game!;
  const i = match.players.indexOf(player.id);
  const seconds = game ? Math.max(0, Math.ceil((game.deadline - now) / 1000)) : 0;
  const key = match.duelId + "-" + game?.round;
  const selected = choice?.key === key ? choice.option : undefined;
  const locked = selected !== undefined || game?.submitted;
  const caption = review?.duelId === match.duelId && (
    <aside className="critic" aria-live="polite">
      <small>
        Round {review.round} · {review.answer && "Answer · " + review.answer}
      </small>
      <em>“{review.banter}”</em>
    </aside>
  );
  const score = (
    <div className="score row">
      <div>
        <small>{player.username} · You</small>
        <strong>{match.scores[i]}</strong>
      </div>
      {result ? (
        <Trophy className="gold" />
      ) : (
        <div
          className="clock"
          style={{
            background: "conic-gradient(#efbc5d " + Math.min(100, (seconds / 15) * 100) + "%,#ffffff20 0)",
          }}
        >
          <b>{seconds}s</b>
        </div>
      )}
      <div>
        <small>{opponent}</small>
        <strong>{match.scores[1 - i]}</strong>
      </div>
    </div>
  );

  if (result)
    return (
      <section className="arena summary panel">
        <div className="eyebrow">✦ &nbsp; Final score &nbsp; ✦</div>
        <h1>{!result.winner ? "A draw" : result.winner === player.id ? "You won!" : "You lost"}</h1>
        {score}
        <p>
          {result.reason === "timeout"
            ? "Reconnect window expired"
            : result.reason === "forfeit"
              ? "Ended by forfeit"
              : "Five rounds complete"}{" "}
          · {result.ratings[i]} Elo
        </p>
        {caption}
        <div className="row actions">
          <button
            className="primary"
            disabled={!connected || stage.waiting}
            onClick={async () => {
              const id = await stage.command((s) => s.emitWithAck("duel:rematch", { duelId: result.duelId }));
              if (id === result.duelId) stage.vote(true);
            }}
          >
            <RotateCw />
            {stage.waiting ? "Waiting for opponent…" : "Rematch"}
          </button>
          <button onClick={back}>Back to lobby</button>
        </div>
      </section>
    );

  if (!game) return null;
  return (
    <section className="arena">
      <div className="eyebrow">Round {game.round} of 5</div>
      {score}
      {game.phase === "paused" ? (
        <div className="banner" role="status">
          Duel paused · Waiting for reconnection · {seconds}s remaining
        </div>
      ) : (
        <div className="question" key={key}>
          <div className="eyebrow">✦ &nbsp; {game.question?.difficulty} &nbsp; ✦</div>
          <h2>{game.question?.prompt}</h2>
          <div className="choices">
            {game.question?.options.map((text, option) => (
              <button
                key={option}
                className={selected === option ? "picked" : ""}
                disabled={!connected || locked || !seconds}
                onClick={async () => {
                  choose({ key, option });
                  const accepted = await stage.command((s) =>
                    s.emitWithAck("duel:answer", { duelId: game.duelId, round: game.round, option }),
                  );
                  if (!accepted) choose((prev) => (prev?.key === key ? undefined : prev));
                }}
              >
                <span>{"ABCD"[option]}</span>
                {text}
              </button>
            ))}
          </div>
          <small aria-live="polite">
            {locked
              ? "Answer locked · Waiting for the other player"
              : !seconds
                ? "Time’s up"
                : "Choose one answer"}
          </small>
        </div>
      )}
      {caption}
      <button
        className="forfeit"
        disabled={!connected}
        onClick={() => {
          if (confirm("Forfeit this duel? Your opponent will win."))
            void stage.command((s) => s.emitWithAck("duel:forfeit", { duelId: game.duelId }));
        }}
      >
        <Flag />
        Forfeit
      </button>
    </section>
  );
}

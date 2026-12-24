import { shows } from "./Genres";
import {useTour} from "./themes/tour";
import { useEffect, useRef, useState } from "react";
import { Flag, LockKeyhole, RotateCw, Trophy, WifiOff } from "lucide-react";
import type { PublicUser } from "@sassbox/shared";
import { Clock, Count, useSeconds } from "./Motion";
import type { Stage } from "./useStage";

const asides = [
  "The popcorn is quiet. You have the floor.",
  "A bold second act. Even the ushers are leaning in.",
  "The plot thickens. So does the queue at concessions.",
  "Somewhere, a very small orchestra is tuning up.",
  "Last reel. Make the credits worth sitting through.",
];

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
  const [choice, choose] = useState<{ key: string; option: number; pending: boolean }>();
  const {chime}=useTour()
  const played=useRef("")
  useEffect(()=>{
    if(!review||!review.answer||!game||game.duelId!==review.duelId)return
    const stamp=review.duelId+"-"+review.round
    if(played.current===stamp||choice?.key!==stamp||choice.pending||game.round!==review.round)return
    played.current=stamp
    chime(game.question?.options[choice.option]===review.answer?"correct":"wrong")
  },[review,choice,game,chime])
  const seconds = useSeconds(game?.deadline);
  const match = result ?? game;
  if (!match) return null;
  const i = match.players.indexOf(player.id);
  const key = match.duelId + "-" + game?.round;
  const selection = choice?.key === key ? choice : undefined;
  const locked = !!selection || game?.submitted;
  const paused = game?.phase === "paused";

  const resolved = review?.duelId === match.duelId ? review : undefined;
  const line =
    resolved?.banter.trim() ||
    (result ? "The credits roll. The debate in the lobby begins." : asides[(game?.round ?? 1) - 1]);
  const caption = (
    <aside className="critic" aria-live="polite" aria-atomic="true">
      <div className="eyebrow">{resolved ? "The critic" : "The projectionist"}</div>
      <em key={line}>“{line}”</em>
      {resolved?.answer && (
        <small>
          Round {resolved.round} answer · {resolved.answer}
        </small>
      )}
    </aside>
  );
  const score = (
    <div className="score">
      <div>
        <small>{player.username} · You</small>
        <strong>
          <Count value={match.scores[i]} />
        </strong>
      </div>
      {game ? (
        <Clock key={game.deadline} deadline={game.deadline} paused={paused} seconds={seconds} />
      ) : (
        <div className="laurels">
          <Trophy />
        </div>
      )}
      <div>
        <small>{opponent}</small>
        <strong>
          <Count value={match.scores[1 - i]} />
        </strong>
      </div>
    </div>
  );

  if (result) {
    const outcome = !result.winner ? "draw" : result.winner === player.id ? "win" : "loss";
    const record = stage.history.matches.find((row) => row.duelId === result.duelId);
    return (
      <section className={"arena summary panel " + outcome}>
        <div className="eyebrow">✦ &nbsp; {shows[result.genre][0]} · Final score &nbsp; ✦</div>
        <h1>{outcome === "draw" ? "A draw" : outcome === "win" ? "You won!" : "You lost"}</h1>
        {score}
        <p>
          {result.reason === "timeout"
            ? "Reconnect window expired"
            : result.reason === "forfeit"
              ? "Ended by forfeit"
              : "Five rounds complete"}
        </p>
        <div className="final-rating">
          <Count value={result.ratings[i]} /> Elo
          {record && (
            <span className={"delta " + (record.delta < 0 ? "negative" : record.delta > 0 ? "positive" : "")}>
              {record.delta > 0 ? "+" : ""}
              {record.delta}
            </span>
          )}
        </div>
        {caption}
        <div className="row actions">
          <button
            className="primary"
            disabled={!connected || stage.waiting || stage.quota !== 0 || result.mode === "public"}
            onClick={async () => {
              const id = await stage.command((s) => s.emitWithAck("duel:rematch", { duelId: result.duelId }));
              if (id === result.duelId) stage.vote(true);
            }}
          >
            <RotateCw />
            {stage.quota !== 0 ? "Play recharging" : stage.waiting ? "Waiting for opponent…" : "Rematch"}
          </button>
          <button onClick={back}>Back to lobby</button>
        </div>
      </section>
    );
  }

  if (!game) return null;
  return (
    <section className="arena">
      <div className="eyebrow round">{shows[game.genre][0]} · Round {game.round} of 5</div>
      {score}
      {paused ? (
        <div className="banner reconnect pause" role="status">
          <WifiOff />
          <span>Duel paused · Waiting for reconnection</span>
          <strong>{seconds}s remaining</strong>
        </div>
      ) : (
        <div className="question" key={key}>
          <div className="ornament">✦ &nbsp; {game.question?.difficulty} &nbsp; ✦</div>
          <h2>{game.question?.prompt}</h2>
          <div className="choices">
            {game.question?.options.map((text, option) => {
              const picked = selection?.option === option;
              return (
                <button
                  key={option}
                  className={picked ? "picked" : ""}
                  aria-pressed={picked}
                  disabled={!connected || locked || !seconds}
                  onClick={async () => {
                    choose({ key, option, pending: true });
                    const accepted = await stage.command((s) =>
                      s.emitWithAck("duel:answer", { duelId: game.duelId, round: game.round, option }),
                    );
                    choose((prev) =>
                      prev?.key !== key ? prev : accepted ? { ...prev, pending: false } : undefined,
                    );
                  }}
                >
                  <span>{picked && !selection.pending ? <LockKeyhole /> : "ABCD"[option]}</span>
                  <b>{text}</b>
                </button>
              );
            })}
          </div>
          <small className={locked ? "locked" : ""} aria-live="polite">
            {locked && <LockKeyhole />}
            {selection?.pending
              ? "Submitting…"
              : locked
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

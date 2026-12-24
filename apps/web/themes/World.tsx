import { useEffect, useLayoutEffect, useRef } from "react";
import { Pause, Play, SkipForward, Volume2, VolumeX } from "lucide-react";
import type { QuizGenre } from "@sassbox/shared";
import { themes } from "./index";
import { useTour } from "./tour";

function Film({ genre, visible }: { genre: QuizGenre; visible: boolean }) {
  const { video, poster } = themes[genre];
  const { paused, hidden, posterOnly } = useTour();
  const player = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const node = player.current;
    if (!node || paused || hidden || !visible) return;
    void node.play().catch(() => {});
    return () => node.pause();
  }, [paused, hidden, visible, posterOnly]);
  return (
    <div
      className="film"
      data-active={visible}
      hidden={!visible}
      style={{ backgroundImage: poster ? "url(" + poster + ")" : undefined }}
    >
      {video && !posterOnly && (
        <video ref={player} preload="auto" muted playsInline loop poster={poster}>
          <source src={video.webm} type="video/webm" />
          <source src={video.mp4} type="video/mp4" />
        </video>
      )}
    </div>
  );
}

export function SoundButton() {
  const { sound, enable, volume, setVolume } = useTour();
  return (
    <>
      <input
        className="volume"
        type="range"
        min="0"
        max="1"
        step=".05"
        aria-label="Volume"
        value={volume}
        onChange={(e) => setVolume(Number(e.target.value))}
      />
      <button
        type="button"
        aria-label={sound ? "Mute sound" : "Enable sound"}
        aria-pressed={sound}
        onClick={() => enable(!sound)}
      >
        {sound ? <Volume2 /> : <VolumeX />}
      </button>
    </>
  );
}

function Entrance({ genre }: { genre: QuizGenre }) {
  const gate = useRef<HTMLDialogElement>(null);
  const { enter } = useTour();
  useLayoutEffect(() => {
    const node = gate.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={gate} className="entrance" aria-labelledby="enter-title" onCancel={() => enter(false)}>
      <div className="eyebrow">{themes[genre].name}</div>
      <h2 id="enter-title">
        Step into <em>{themes[genre].tagline.toLowerCase()}</em>
      </h2>
      <button className="primary" onClick={() => enter(true)}>
        <Volume2 /> Enter with sound
      </button>
      <button onClick={() => enter(false)}>
        <VolumeX /> Continue muted
      </button>
    </dialog>
  );
}

export function World({ genre }: { genre: QuizGenre }) {
  const tour = useTour();
  const { signup, hidden, paused, posterOnly, next, held, hold, select, pause, gate } = tour;
  const stage = useRef<HTMLDivElement>(null);
  const stopped = paused || hidden || posterOnly;
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = themes[genre].slug;
    document.documentElement.style.setProperty(
      "--scene-image",
      themes[genre].poster ? "url(" + themes[genre].poster + ")" : "none",
    );
  }, [genre, posterOnly]);
  useEffect(() => {
    const node = stage.current!;
    if (stopped) return;
    let frame = 0;
    function move(e: PointerEvent) {
      if (e.pointerType === "touch" && genre !== "geography") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const offset = (n: number) => Math.max(-1, Math.min(1, n * 2 - 1));
        node.style.setProperty(
          "--x",
          String(offset(e.clientX / innerWidth) * (genre === "geography" && e.buttons ? 5 : 1)),
        );
        node.style.setProperty("--y", String(offset(e.clientY / innerHeight)));
      });
    }
    window.addEventListener("pointermove", move);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
    };
  }, [stopped, genre]);
  const standby = tour.running ? next : undefined;
  return (
    <>
      <div ref={stage} className="landscape" data-world={genre} data-paused={stopped} aria-hidden="true">
        <div className="depth">
          {standby && standby !== genre && <Film key={standby} genre={standby} visible={false} />}
          <Film key={genre} genre={genre} visible />
        </div>
        {!posterOnly && <div key={genre} className="embers" data-kind={themes[genre].particles} />}
      </div>
      <div className={signup ? "media-tools tour-controls" : "media-tools"}>
        {!posterOnly && (
          <button
            aria-label={
              signup
                ? held || paused
                  ? "Resume tour"
                  : "Pause tour"
                : paused
                  ? "Play scenery"
                  : "Pause scenery"
            }
            onClick={() => {
              if (signup && held) {
                hold(false);
                pause(false);
              } else pause(!paused);
            }}
          >
            {held || paused ? <Play /> : <Pause />}
            {signup && (held || paused) && <span>Resume tour</span>}
          </button>
        )}
        {signup && (
          <button aria-label="Next world" onClick={() => select(next, false)}>
            <SkipForward />
          </button>
        )}
        <SoundButton />
      </div>
      {gate && <Entrance genre={genre} />}
    </>
  );
}

import { useLayoutEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { Crest } from "./ui";

const quotes = [
  "Every frame was drawn with care.",
  "Your guesses took considerably less.",
  "Let’s call it instinct.",
];
const key = "sassbox:opening";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let seen = false;

function firstVisit() {
  if (seen) return false;
  try {
    return !sessionStorage.getItem(key);
  } catch {
    return true;
  }
}

export function Reel({ demo = false }: { demo?: boolean }) {
  const [playing, play] = useState(() => !demo && !reduced.matches && firstVisit());
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    if (!demo) {
      seen = true;
      try {
        sessionStorage.setItem(key, "1");
      } catch {
        // The in-memory flag also covers browsers with storage disabled.
      }
    }
    if (!playing) return;
    const node = dialog.current!;
    const stop = () => play(false);
    node.showModal();
    node.focus();
    reduced.addEventListener("change", stop);
    return () => {
      reduced.removeEventListener("change", stop);
      node.close();
    };
  }, [playing, demo]);

  return (
    <>
      <button className="replay" aria-label="Replay reel" title="Replay reel" onClick={() => play(true)}>
        <Play size={16} /><span>Replay reel</span>
      </button>
      {playing && (
        <dialog className="opening" aria-label="Opening reel" ref={dialog}
          onPointerMove={(event) => {
            if (event.pointerType === "mouse") event.currentTarget.dataset.moved = "true";
          }}
          onCancel={() => play(false)} onClick={() => play(false)}
          onAnimationEnd={(event) => {
            if (event.animationName === "part-curtain") play(false);
          }}>
          <div className="projection">
            <Crest />
            <div className="frames">
              {quotes.map((quote) => <em key={quote}>{quote}</em>)}
            </div>
            <div className="track" />
          </div>
          <button>Skip reel · Esc</button>
        </dialog>
      )}
    </>
  );
}

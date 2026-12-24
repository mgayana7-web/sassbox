import { useEffect, useRef, useState } from "react";
import { Star, X } from "lucide-react";
import type { QuizGenre } from "@sassbox/shared";
import { mascot, type Extra } from "./themes/performers";
import { themes } from "./themes";
import { useTour } from "./themes/tour";

export type Attachment =
  | { kind: "gif"; name: string; url: string; genre: QuizGenre }
  | { kind: "sticker"; name: string; genre: QuizGenre }
  | { kind: "invite"; name: string; genre: QuizGenre };

const packs: Record<QuizGenre, string[]> = {
  bollywood: ["Action!", "Take two", "Final cut"],
  hollywood: ["Golden phoenix", "Flight of fire", "Rising phoenix"],
  general_current_affairs: ["Message bottle", "High tide", "Drifting mail"],
  sitcoms: ["Cloud pal", "Blushing cloud", "Rain check"],
  slangs: ["Hype frog", "Frog drop", "Neon bounce"],
  geography: ["Eagle glide", "Eagle salute", "Eagle flight"],
  maths: ["Crystal smile", "Prism wink", "Diamond surprise"],
  animals: ["Deer", "Fox", "Owl"],
  animation: ["Sky-whale", "Dreaming whale", "Happy whale"],
  science: ["Happy planet", "Sleeping moon", "Surprised star"],
};

function WorldSticker({ genre, variant, name }: { genre: Extra; variant: number; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { paused, hidden, posterOnly } = useTour();
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context || hidden) return;
    let frame = 0,
      last = -100;
    const draw = (now: number) => {
      if (!paused && !posterOnly) frame = requestAnimationFrame(draw);
      if (now - last < 60) return;
      last = now;
      const t = posterOnly ? 0 : now / 1000;
      context.clearRect(0, 0, 256, 256);
      context.save();
      context.translate(128, genre === "bollywood" ? 150 : 128);
      context.rotate((variant - 1) * 0.22);
      const scale = genre === "bollywood" || genre === "hollywood" || genre === "geography" ? 1 : 1.55;
      context.scale(scale, scale);
      mascot(context, genre, t + variant, variant === 1 ? 0 : 10);
      if (genre === "maths") {
        context.font = "bold 20px system-ui";
        context.fillStyle = "#301644";
        context.textAlign = "center";
        context.fillText(["•ᴗ•", "˘ᴗ•", "•o•"][variant], 0, 3);
      }
      context.restore();
      context.font = "36px system-ui";
      context.fillStyle = "#fff0af";
      context.fillText(["✦", "♥", "!"][variant], 186, 56);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [genre, variant, paused, hidden, posterOnly]);
  return <canvas role="img" aria-label={name} className="sticker" width={256} height={256} ref={canvas} />;
}

function Sticker({ name, genre }: { name: string; genre: QuizGenre }) {
  const n = packs[genre]?.indexOf(name) ?? 0;
  if (genre !== "animation" && genre !== "science" && genre !== "animals")
    return <WorldSticker genre={genre} variant={n} name={name} />;
  const face = n === 1 ? "#f19256" : n === 2 ? "#d5afff" : "#ffcd79";
  const sleepy = genre !== "animals" && n === 1;
  return (
    <svg className="sticker" viewBox="0 0 108 100" role="img" aria-label={name}>
      <g stroke="#39254b" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        {genre === "animals" ? (
          <>
            {n === 0 && (
              <path
                fill="none"
                stroke="#ffe2a2"
                strokeWidth="5"
                d="M43 43Q20 23 37 8M27 25L16 15M65 43Q88 23 71 8M81 25L92 15"
              />
            )}
            <path
              fill={face}
              d={
                n === 1
                  ? "M24 49L16 13L43 35H65L92 13L84 49Q99 75 54 94Q9 75 24 49Z"
                  : "M25 51Q8 50 9 29Q23 26 35 39Q54 26 73 39Q85 26 99 29Q100 50 83 51Q92 93 54 93Q16 93 25 51Z"
              }
            />
            <path
              fill="#fff1d3"
              stroke="none"
              d={
                n === 2
                  ? "M54 54C15 21 14 92 54 80C94 92 93 21 54 54Z"
                  : "M23 63Q48 62 54 73Q60 62 85 63Q79 83 54 91Q29 83 23 63"
              }
            />
            <path fill="#432739" d="M48 69H60L54 75Z" />
          </>
        ) : genre === "science" ? (
          <>
            <path
              fill={["#53dbdb", "#aaabff", "#ffd363"][n]}
              d={
                n === 2
                  ? "M54 9L69 34L99 40L78 64L81 92L54 79L27 92L30 64L9 40L39 34Z"
                  : "M90 53A36 36 0 1 1 18 53A36 36 0 0 1 90 53"
              }
            />
            {n === 0 && <path stroke="#ffe3a9" strokeWidth="6" fill="none" d="M20 52C-40 104 145 53 89 42" />}
            <circle cx="44" cy="34" r="5" fill="white" opacity=".6" stroke="none" />
          </>
        ) : (
          <>
            <path
              fill="#8cc4fc"
              d="M19 57Q3 56 4 33Q16 34 23 46Q20 23 35 23Q36 36 30 42C73-9 124 62 87 81Q38 105 19 57Z"
            />
            <path fill="#ffedcd" d="M36 78Q70 83 98 65Q91 98 36 78" />
            <path fill="#8cc4fc" d="M42 68Q42 79 20 84L34 66" />
            <path fill="none" stroke="#bcfaff" d="M60 24Q54 6 45 14M64 23Q70 3 79 13" />
          </>
        )}
        <g
          transform={
            genre === "animation" ? "translate(14 -5)" : genre === "science" ? "translate(0 -9)" : ""
          }
        >
          {sleepy ? (
            <path d="M34 57q5 6 10 0M64 57q5 6 10 0" fill="none" />
          ) : (
            <path strokeWidth="6" d="M39 55v4M69 55v4" />
          )}
          {genre !== "animals" && (
            <path d={n === 2 ? "M50 63q4-8 8 0q-4 8-8 0Z" : "M49 61q5 7 10 0"} fill="none" />
          )}
        </g>
      </g>
    </svg>
  );
}

export function Media({ item }: { item: Attachment }) {
  const { posterOnly } = useTour();
  if (item.kind === "sticker") return <Sticker {...item} />;
  if (item.kind === "gif")
    return (
      <img
        loading="lazy"
        width="260"
        height="146"
        alt={item.name}
        src={posterOnly ? themes[item.genre].poster : item.url}
      />
    );
  return (
    <div
      className="invite-art"
      style={{
        backgroundImage: "linear-gradient(#05061533,#050615ed),url(" + themes[item.genre].poster + ")",
      }}
    >
      <small>Duel invitation</small>
      <b>{themes[item.genre].name}</b>
      <small>5 rounds · 15s each</small>
    </div>
  );
}

// Local GIPHY stand-in. Neither user input nor arbitrary message URLs become image sources.

const titles: Record<string, string[]> = {
  animals: ["Forest magic", "Emerald glow"],
  bollywood: ["Monsoon dance", "Cinema lights"],
  hollywood: ["Studio lights", "Golden reel"],
  "current-affairs": ["Storm at sea", "Aurora"],
  sitcoms: ["Sugar clouds", "Sunset"],
  "slang-and-pop": ["Night bloom", "Neon forest"],
  geography: ["River view", "Alpine light"],
  mathematics: ["Quartz canyon", "Crystal light"],
  "animated-films": ["Floating island", "Lantern wishes"],
  science: ["Orbit", "Cosmic glow"],
};
export function Picker({
  genre,
  close,
  send,
}: {
  genre: QuizGenre;
  close: () => void;
  send: (item: Attachment) => void;
}) {
  const [tab, setTab] = useState("Stickers");
  const [query, search] = useState("");
  const [favs, save] = useState<string[]>(read("favourites"));
  const [recent, remember] = useState<string[]>(read("recent"));
  function read(key: string): string[] {
    try {
      const data = JSON.parse(sessionStorage.getItem("sassbox:media:" + key) ?? "[]");
      return Array.isArray(data) ? data.filter((v) => typeof v === "string") : [];
    } catch {
      return [];
    }
  }
  function store(key: string, values: string[]) {
    try {
      sessionStorage.setItem("sassbox:media:" + key, JSON.stringify(values));
    } catch {
      /* session only */
    }
  }
  const slug = themes[genre].slug;
  const items: Attachment[] = [
    ...(packs[genre] ?? []).map((name) => ({ kind: "sticker" as const, name, genre })),
    ...(titles[slug] ?? []).map((name, i) => ({
      kind: "gif" as const,
      name,
      genre,
      url: "/sample-media/" + slug + i + ".gif",
    })),
  ];
  const shown = items.filter(
    (item) =>
      item.name.toLowerCase().includes(query.toLowerCase().trim()) &&
      (tab === "Recent"
        ? recent.includes(item.name)
        : tab === "Favourites"
          ? favs.includes(item.name)
          : item.kind === (tab === "GIFs" ? "gif" : "sticker")),
  );
  if (tab === "Recent") shown.sort((a, b) => recent.indexOf(a.name) - recent.indexOf(b.name));
  return (
    <div className="picker" role="region" aria-label="Media preview">
      <div className="row">
        <input
          autoFocus
          placeholder="Search this world"
          aria-label="Search media"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <button aria-label="Close picker" onClick={close}>
          <X />
        </button>
      </div>
      <div className="tabs">
        {["Stickers", "GIFs", "Recent", "Favourites"].map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="media-grid">
        {shown.map((item) => (
          <div key={item.name}>
            <button
              aria-label={"Send " + item.name}
              onClick={() => {
                const updated = [item.name, ...recent.filter((n) => n !== item.name)].slice(0, 20);
                remember(updated);
                store("recent", updated);
                send(item);
                close();
              }}
            >
              <Media item={item} />
            </button>
            <button
              aria-pressed={favs.includes(item.name)}
              aria-label={"Favourite " + item.name}
              onClick={() => {
                const updated = favs.includes(item.name)
                  ? favs.filter((n) => n !== item.name)
                  : [item.name, ...favs];
                save(updated);
                store("favourites", updated);
              }}
            >
              <Star />
            </button>
          </div>
        ))}
      </div>
      {!shown.length && <small>No matches here yet.</small>}
      {tab === "GIFs" && <small>Original sample GIFs · Local preview</small>}
    </div>
  );
}

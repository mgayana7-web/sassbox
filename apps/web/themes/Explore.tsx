import { nasa, mathCredits, studios, outtakes } from "./program";
import { lazy, Suspense } from "react";
import { useRef, useState, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { Clapperboard, X, Binoculars, Lightbulb } from "lucide-react";
import { Actors } from "./Actors";
import { guides, initial, licensedFrames, type Featured } from "./fieldGuide";
import { useTour } from "./tour";
import { SoundButton } from "./World";
import "./explore.css";

const Formula = lazy(() => import("./Formula"));
export function Explore({ genre, lobby = false }: { genre: Featured; lobby?: boolean }) {
  const tour = useTour();
  const [take, retake] = useState(0);
  const [open, setOpen] = useState(false);
  const guide = guides[genre];
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, set] = useState(initial);
  const news = genre === "general_current_affairs",
    math = genre === "maths",
    geo = genre === "geography";
  const film = genre === "bollywood" || genre === "hollywood",
    wild = genre === "animals";
  const idx = Math.max(0, view.selected);
  const [name, fact, credit, link] = guide.items[idx];
  const art = licensedFrames[genre];
  const strip = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; start: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const node = dialog.current!;
    node.showModal();
    tour.practice(true);
    return () => {
      node.close();
      tour.practice(false);
    };
  }, [open, tour.practice]);
  function pick(selected: number) {
    retake(0);
    set((v) => ({ ...v, selected }));
    if (genre === "animation" && selected === 0) tour.interact();
    else tour.chime(wild ? "animal" : "tap", selected);
  }
  const advance = () => {
    const next = (idx + 1) % guide.items.length;
    pick(next);
    strip.current?.children[next]?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: tour.posterOnly ? "instant" : "smooth",
    });
  };
  return (
    <>
      <button className={lobby ? "try" : "summon"} onClick={() => setOpen(true)}>
        <span aria-hidden>✦</span> {guide.invite}
      </button>
      {open &&
        createPortal(
          <dialog
            className="explore"
            ref={dialog}
            aria-labelledby="guide-title"
            onCancel={() => setOpen(false)}
          >
            <header>
              <h2 id="guide-title">{guide.title}</h2>
              <SoundButton />
              <button aria-label="Close explorer" onClick={() => setOpen(false)}>
                <X />
              </button>
            </header>
            <div
              className="vista"
              style={{ backgroundPosition: 50 + view.pan * 15 + "% center" }}
              onPointerDown={(e) => {
                if ((e.target as Element).closest("button")) return;
                (e.target as Element).setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY, start: view.pan };
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d) return;
                const diff = genre === "science" ? d.y - e.clientY : e.clientX - d.x;
                const pan = Math.max(-1, Math.min(1, d.start + diff / 145));
                if (film && strip.current)
                  strip.current.scrollLeft =
                    ((pan + 1) * (strip.current.scrollWidth - strip.current.clientWidth)) / 2;
                set((v) => ({ ...v, pan }));
              }}
              onLostPointerCapture={() => (drag.current = null)}
            >
              <Actors
                genre={genre}
                view={genre === "hollywood" ? { ...view, selected: idx } : view}
                onPick={pick}
              />
              {math && (
                <div className="floating-equation">
                  <Suspense fallback={name}>
                    <Formula index={idx} />
                  </Suspense>
                </div>
              )}
              {(genre === "bollywood" || news) && (
                <button className="clap" onClick={advance}>
                  <Clapperboard /> {news ? "Flip page" : "Next quote"}
                </button>
              )}
            </div>
            <div className="controls">
              <small>{guide.help}</small>
              {genre === "hollywood" && <span className="studio-description">{studios.join(", ")}</span>}
              <div className="knobs">
                {geo || math ? (
                  <label>
                    {geo ? "Zoom" : "Amplitude"}
                    <input
                      type="range"
                      min=".55"
                      max="1.65"
                      step=".05"
                      value={view.zoom}
                      onChange={(e) => set({ ...view, zoom: +e.target.value })}
                    />
                  </label>
                ) : genre === "bollywood" ? (
                  <button
                    aria-pressed={view.lit}
                    onClick={() => {
                      set({ ...view, lit: !view.lit });
                      tour.chime();
                    }}
                  >
                    <Lightbulb /> Marquee {view.lit ? "on" : "off"}
                  </button>
                ) : wild ? (
                  <button
                    aria-pressed={view.zoom > 1}
                    onClick={() => {
                      set({ ...view, zoom: view.zoom === 1 ? 1.55 : 1 });
                      tour.chime();
                    }}
                  >
                    <Binoculars /> {view.zoom > 1 ? "Wide view" : "Binoculars"}
                  </button>
                ) : (
                  <label>
                    Speed{" "}
                    <input
                      type="range"
                      min=".2"
                      max="2"
                      step=".1"
                      value={view.speed}
                      onChange={(e) => set({ ...view, speed: Number(e.target.value) })}
                    />
                  </label>
                )}
                <label>
                  {film
                    ? "Film strip"
                    : math
                      ? "Frequency"
                      : geo
                        ? "Spin"
                        : genre === "science"
                          ? "Tilt"
                          : "Pan"}
                  <input
                    type="range"
                    min="-1"
                    max="1"
                    step=".01"
                    value={view.pan}
                    onChange={(e) => {
                      const pan = Number(e.target.value);
                      if (film && strip.current)
                        strip.current.scrollLeft =
                          ((pan + 1) * (strip.current.scrollWidth - strip.current.clientWidth)) / 2;
                      set({ ...view, pan });
                    }}
                  />
                </label>
              </div>
              {geo && (
                <div className="subjects">
                  <button onClick={() => set({ ...view, lit: !view.lit })}>
                    {view.lit ? "Night" : "Day"}
                  </button>
                  {["Clear", "Rain", "Snow", "Clouds"].map((weather) => (
                    <button
                      key={weather}
                      aria-pressed={view.weather === weather}
                      onClick={() => {
                        set({ ...view, weather });
                        tour.chime("tap", weather === "Rain" ? 3 : 0);
                      }}
                    >
                      {weather}
                    </button>
                  ))}
                </div>
              )}
              <div
                ref={strip}
                className={film ? "film-strip" : "subjects"}
                onPointerDown={(e) => {
                  if (!film) return;
                  const el = e.currentTarget,
                    start = e.clientX,
                    offset = el.scrollLeft;
                  el.onpointermove = (m) => {
                    if (m.buttons) el.scrollLeft = offset + start - m.clientX;
                  };
                  el.onpointerup = el.onpointercancel = () => {
                    el.onpointermove = null;
                  };
                }}
              >
                {guide.items.map(([title], i) => (
                  <button key={title} aria-pressed={i === idx} onClick={() => pick(i)}>
                    {title}
                  </button>
                ))}
              </div>
              <div className="guide-note" role="status">
                <strong>{name}</strong>{" "}
                <span key={idx}>{film || genre === "sitcoms" ? <q>{fact}</q> : fact}</span>
                {link ? (
                  <a href={link} target="_blank" rel="noreferrer">
                    {" "}
                    {credit} source
                  </a>
                ) : credit && !math ? (
                  <cite> - {credit}</cite>
                ) : null}
                {math && (
                  <p>
                    <q>{mathCredits[idx % 3][0]}</q> - {mathCredits[idx % 3][1]}
                  </p>
                )}
                {(geo || news) && (
                  <a className="earth-credit" href={nasa} target="_blank" rel="noreferrer">
                    Earth imagery / NASA Earth Observatory / Blue Marble
                  </a>
                )}
              </div>
              <div className="outtake" key={idx + "-" + take}>
                <div aria-live="polite">
                  <small>Projectionist</small>
                  {outtakes[genre][(idx + take) % outtakes[genre].length]}
                </div>
                <button
                  onClick={() => {
                    retake((n) => n + 1);
                    tour.chime();
                  }}
                >
                  Another take
                </button>
                {(genre === "sitcoms" || genre === "hollywood") && (
                  <button onClick={advance}>{genre === "sitcoms" ? "Next quote" : "Next pair"}</button>
                )}
              </div>
              {art && (
                <figure>
                  <img src={art.src} alt="" />
                  <figcaption>{art.credit}</figcaption>
                </figure>
              )}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}

import { earthMap } from "./globe";
import { useEffect, useRef, useState } from "react";
import type { QuizGenre } from "@sassbox/shared";
import { solar, safari, premiere } from "./expeditions";
import { initial, type View, type Target } from "./fieldGuide";
import { perform } from "./performers";
import { useTour } from "./tour";

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const paths = new Map<string, Path2D>();
function shape(c: Pen, path: string, color: string | CanvasGradient) {
  if (!paths.has(path)) paths.set(path, new Path2D(path));
  c.fillStyle = color;
  c.fill(paths.get(path)!);
}
function dot(c: Pen, x: number, y: number, r: number, color: string | CanvasGradient) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function light(c: Pen, x: number, y: number, r: number, color: string) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color);
  glow.addColorStop(1, color.slice(0, 7) + "00");
  dot(c, x, y, r, glow);
}

function whale(c: Pen, t: number) {
  const ink = c.createLinearGradient(0, -39, 0, 45);
  ink.addColorStop(0, "#fff4c2");
  ink.addColorStop(0.13, "#97dcfa");
  ink.addColorStop(0.5, "#405298");
  ink.addColorStop(0.86, "#432b65");
  ink.addColorStop(1, "#ffe8b9");
  c.save();
  c.translate(-83, -5);
  c.rotate(0.35 * Math.sin(t * 2.3));
  shape(c, "M7 3Q-25 12-43-7Q-66-33-91-27Q-65-3-52 1Q-78 0-88 19Q-57 23-35 7L7 14Z", ink);
  c.restore();
  shape(c, "M-94 -6C-34 7-29-49 70-34C126-28 128 11 96 28C44 63-16 30-47 14L-94 7Z", ink);
  shape(c, "M-37 17Q49 42 113 11Q73 75-37 17", "#ffdfbd");
  c.strokeStyle = "#a28099";
  c.lineWidth = 1.2;
  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(35 + i * 10, 28 - i * 1.65);
    c.quadraticCurveTo(32 + i * 11, 37, 22 + i * 10, 38);
    c.stroke();
  }
  dot(c, 73, 7, 4, "#1d1634");
  dot(c, 74, 6, 1.6, "#fff7d7");
  for (let i = 0; i < 17; i++)
    dot(c, -27 + i * 6, 3 - 14 * Math.sin(i * 0.17) + Math.sin(i * 4) * 5, 1 + (i % 3) * 0.3, "#fff1ba");
  c.save();
  c.translate(22, 16);
  c.rotate(0.28 * Math.cos(t * 2.3));
  shape(c, "M8 1Q-20 46-86 42Q-32 24-22 0Q0-15 8 1", ink);
  c.restore();
}
function lantern(c: Pen, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  light(c, 0, 0, 48, "#ffa52e88");
  const paper = c.createLinearGradient(0, -18, 0, 18);
  paper.addColorStop(0, "#ef6733");
  paper.addColorStop(0.74, "#fff5a4");
  paper.addColorStop(1, "#e66826");
  shape(c, "M-13-14Q0-21 13-14L9 14Q0 19-9 14Z", paper);
  shape(c, "M-9 14Q0 12 9 14Q0 18-9 14", "#85402b");
  dot(c, 0, 12, 3, "#fffece");
  c.restore();
}

function sky(c: Pen, t: number, since: number, pointer: { x: number; y: number }, view: View) {
  const a = t * 0.57;
  const x = 451 + 145 * pointer.x + 80 * view.pan + 45 * Math.sin(1.95 * a - 0.65);
  const y =
    180 + 83 * pointer.y + (view.selected === 2 ? 72 : view.selected === 1 ? -48 : 0) + 46 * Math.sin(2 * a);
  for (let i = 0; i < 20; i++)
    dot(c, x - 93 - i * 4, y + Math.sin(i * 0.6 + t * 3) * 9, 1.5 - i * 0.055, "#ffe9b4");
  c.save();
  c.translate(x, y);
  c.rotate(0.14 * Math.cos(a * 2));
  light(c, 0, 0, 164, "#c0fbff77");
  c.scale(1.04, 1.04);
  whale(c, t);
  c.restore();
  for (let i = 0; i < 6; i++)
    lantern(
      c,
      220 + i * 82 + 17 * Math.sin(t + i),
      500 - ((t * (31 + i * 4) + i * 93) % 540),
      0.4 + 0.18 * (i % 3),
    );
  if (since < 3) lantern(c, 430 + 42 * Math.sin(since * 2), 451 - 170 * since, 1.55);
}

const antlers = new Path2D("M1-5Q-9-20-6-32M-6-19L-19-26L-22-33M-15-24L-16-35M-6-23L1-31");
function deer(c: Pen, stride: number, graze: number, look: boolean, fox = false) {
  const fur = c.createLinearGradient(0, -26, 0, 22);
  fur.addColorStop(0, fox ? "#fff6d3" : "#fff2a6");
  fur.addColorStop(0.34, fox ? "#fb752b" : "#edac49");
  fur.addColorStop(1, fox ? "#822939" : "#925036");
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const angle = side * stride * end * 0.72;
      c.save();
      c.translate(end * 21, 4);
      c.rotate(angle);
      const color = side === 1 ? fur : "#9e593a";
      shape(c, "M-7-5L7-6L3 21H-3Z", color);
      c.translate(0, 20);
      c.rotate(end * Math.max(0, -angle) * 1.3);
      shape(c, "M-3-2H3L1 23L6 27H-2Z", color);
      c.restore();
    }
  }
  if (fox) {
    shape(c, "M-20-2Q-47-24-81-1Q-55 25-20 4", fur);
    shape(c, "M-65-9L-81-1L-63 9L-67 1L-60-4Z", "#fff3c9");
  } else shape(c, "M-22 4Q-42-1-38-19L-22-9Z", "#fff5c5");
  shape(c, "M-31 2Q-33-17-16-14L19-12Q36-15 30 4Q26 19-2 13L-25 10Z", fur);
  if (!fox) for (let j = 0; j < 5; j++) dot(c, -22 + j * 6, -6 + Math.sin(j * 4) * 2, 1.5, "#ffeeb2");
  c.save();
  c.translate(20, -2);
  c.rotate(graze * 1.93);
  if (fox) c.scale(1, 0.64);
  shape(c, "M-8-8Q8-11 15-37L23-33L11 5L1 9Z", fur);
  c.translate(19, -35);
  if (look) c.scale(-1, 1);
  shape(c, "M-6 1L-14-17Q-3-16 1-7L10-18L9-5L24 2L21 8L5 8Q-9 6-6 1", fur);
  dot(c, 8, -1, 1.8, "#171426");
  dot(c, 22, 3, 2, "#302033");
  if (!fox) {
    c.strokeStyle = "#ffe398";
    c.lineWidth = 2;
    c.stroke(antlers);
  }
  c.restore();
}

function forest(c: Pen, t: number, since: number) {
  c.save();
  c.translate(502, 415);
  c.rotate(-0.09);
  shape(c, "M-37 6Q-43-13-31-20L-19-17L-5-27L-8-17L32-17Q45-14 39 5Z", "#412a29");
  shape(c, "M-35-14L-27-19L28-16L-16-12Z", "#aa844a");
  dot(c, 30, -6, 11, "#785338");
  dot(c, 30, -6, 7, "#bf9863");
  dot(c, 30, -6, 4, "#785338");
  c.restore();
  // The lead stag stays inside the clear space between headline and form.
  const beat = t * 1.35;
  const looking = since < 0.55;
  const gallop = since < 2 || Math.cos(beat) > -0.65;
  const xLead = 412 + 53 * Math.sin(beat);
  const lift = gallop ? Math.abs(Math.sin(t * 6.75)) : 0;
  const graze = gallop ? 0 : Math.min(1, (-0.65 - Math.cos(beat)) * 3);
  c.save();
  c.translate(xLead, 236 - 26 * lift);
  light(c, 0, 0, 158, "#ffce6b88");
  c.scale(1.94, 1.94);
  c.shadowColor = "#ffbc47";
  c.shadowBlur = 8;
  deer(c, gallop ? Math.sin(t * 13.5) : 0.1, graze, looking);
  c.restore();
  for (let i = 0; i < 4; i++) {
    const fox = i === 3;
    const f = (t + i * 1.86 + 4.14) % (fox ? 4.2 : 7.2);
    const grazing = !fox && f > 2.49 && f < 4.09;
    const run = fox ? f / 4.2 : (f - Math.min(1.6, Math.max(0, f - 2.49))) / 5.6;
    const x = fox ? 900 - run * 960 : run * 970 - 60;
    const jump = Math.max(0, 1 - ((x - 502) / 96) ** 2);
    const size = fox ? 0.6 : 1 - i * 0.11;
    const foot = 418 - i * 9;
    light(c, x, foot - size * 40, 50, "#ffc76042");
    c.save();
    c.translate(x, foot - 48 * size - 63 * jump - (grazing ? 0 : Math.abs(Math.sin(t * 7 + i)) * 7));
    c.scale(fox ? -size : size, fox ? size * 0.65 : size);
    deer(
      c,
      grazing ? 0 : Math.sin(t * 14 + i),
      grazing && since > 0.55 ? Math.sin(((f - 2.49) * Math.PI) / 1.6) ** 0.28 : 0,
      since < 0.55,
      fox,
    );
    c.restore();
  }
}

export function Actors({
  genre,
  wallpaper = false,
  frozen = false,
  view = initial,
  onPick,
}: {
  genre: QuizGenre;
  wallpaper?: boolean;
  frozen?: boolean;
  view?: View;
  onPick?: (id: number) => void;
}) {
  const [map, load] = useState<Uint32Array>();
  useEffect(() => {
    if (genre !== "geography" && genre !== "general_current_affairs") return;
    let active = true;
    earthMap().then((pixels) => {
      if (active) load(pixels);
    });
    return () => {
      active = false;
    };
  }, [genre]);
  const settings = useRef(view);
  useEffect(() => {
    settings.current = view;
  }, [view]);
  const hits = useRef<Target[]>([]);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { paused, hidden, posterOnly, pulse } = useTour();
  const time = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (wallpaper || posterOnly || (genre !== "hollywood" && genre !== "animation")) return;
    function update(event: PointerEvent) {
      if (event.target instanceof Element && event.target.closest("button,form")) return;
      if (genre==="hollywood" && canvas.current) {
        const rect=canvas.current.getBoundingClientRect();
        const fraction=(value:number)=>Math.min(1,Math.max(-1,value*2-1));
        pointer.current={x:fraction((event.clientX-rect.left)/rect.width),y:fraction((event.clientY-rect.top)/rect.height)};
        return;
      }
      pointer.current = { x: (2 * event.clientX) / innerWidth - 1, y: (2 * event.clientY) / innerHeight - 1 };
    }
    window.addEventListener("pointermove", update);
    window.addEventListener("pointerdown", update);
    return () => {
      window.removeEventListener("pointermove", update);
      window.removeEventListener("pointerdown", update);
    };
  }, [genre, wallpaper, posterOnly]);
  const touch = useRef({ count: pulse, start: -10000 });
  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext("2d");
    if (!ctx || hidden || frozen) return;
    if (touch.current.count !== pulse) touch.current = { count: pulse, start: performance.now() };
    let frame = 0,
      last = performance.now() - 50;
    const draw = (now: number) => {
      if (!paused && !posterOnly) frame = requestAnimationFrame(draw);
      if (!posterOnly && !paused && now - last < (wallpaper ? 62 : map ? 30 : 15)) return;
      const since = (now - touch.current.start) / 1000;
      const view = settings.current;
      const speed = wallpaper
        ? 0.23
        : genre === "animals" && since < 0.55
          ? 0
          : genre === "animals" && since < 2
            ? 2.1
            : view.speed;
      time.current += Math.min(0.12, (now - last) / 1000) * speed;
      last = now;
      ctx.clearRect(0, 0, 860, 470);
      const targets = hits.current;
      targets.length = 0;
      ctx.save();
      if (genre === "animation" && view.selected === 0 && posterOnly) lantern(ctx, 409, 320, 1.5);
      if (genre === "animals") {
        ctx.translate(430 + view.pan * 155, 235);
        ctx.scale(view.zoom, view.zoom);
        ctx.translate(-430, -235);
        safari(ctx, time.current, targets);
        forest(ctx, time.current, since);
        targets.push({ id: 7, x: 412 + 53 * Math.sin(time.current * 1.35), y: 204, r: 99 });
      } else if (genre === "science") solar(ctx, time.current, view, targets);
      else if (genre === "animation") {
        sky(ctx, time.current, since, pointer.current, view);
        targets.push({ x: 430, y: 240, r: 460, id: 0 });
      } else perform(ctx, genre, time.current, since, pointer.current, view, targets, map);
      if (genre === "bollywood") premiere(ctx, time.current, view);
      ctx.restore();
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [genre, wallpaper, paused, hidden, posterOnly, pulse, frozen, map, paused || posterOnly ? view : null]);
  return (
    <canvas
      data-actor-world={genre}
      aria-hidden="true"
      className="actors"
      width="860"
      height="470"
      ref={canvas}
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        if (
          !onPick ||
          !drag.current ||
          Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) > 7
        )
          return;
        const b = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - b.left) * 860) / b.width,
          y = ((e.clientY - b.top) * 470) / b.height;
        const px = genre === "animals" ? 430 + (x - 430 - view.pan * 155) / view.zoom : x;
        const py = genre === "animals" ? 235 + (y - 235) / view.zoom : y;
        const dist = (a: Target) => Math.hypot(a.x - px, a.y - py);
        const pick = hits.current
          .filter((a) => dist(a) < Math.max(a.r, 28))
          .sort((a, b) => dist(a) - dist(b))[0];
        if (pick) onPick(pick.id);
      }}
    />
  );
}

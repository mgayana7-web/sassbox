import type { View, Target } from "./fieldGuide";
import { globe } from "./globe";
import { program, studios } from "./program";
import type { QuizGenre } from "@sassbox/shared";

type Pen = CanvasRenderingContext2D;
export type Extra = Exclude<QuizGenre, "science" | "animals" | "animation">;
const { sin, cos, PI } = Math;
const turn = PI * 2;

// All performers are drawn at a local origin so chat can reuse them at sticker scale.
const paths = new Map<string, Path2D>();
function fill(c: Pen, d: string, color: string | CanvasGradient) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  c.fillStyle = color;
  c.fill(paths.get(d)!);
}
function oval(c: Pen, x: number, y: number, w: number, h: number, color: string | CanvasGradient) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, turn);
  c.fill();
}
function place(c: Pen, x: number, y: number, scale: number, angle: number, paint: () => void) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
  paint();
  c.restore();
}
function fade(c: Pen, a: string, b: string) {
  const g = c.createLinearGradient(0, -56, 0, 62);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
function face(c: Pen, y: number) {
  for (const x of [-14, 14]) {
    oval(c, x, y, 4, 6, "#2a153b");
    oval(c, x - 1, y - 2, 1.5, 2, "white");
    oval(c, x * 1.6, y + 7, 5, 2.5, "#ff7a89");
  }
  fill(c, "M-6 7Q0 12 6 7Q0 19-6 7", "#512344");
}

function slate(c: Pen, t: number) {
  fill(c, "M-66-38H66V51H-66Z", "#33152a");
  fill(c, "M-63-35H63V-11H-63Z", "#ffba4a");
  place(c, -65, -40, 1, -0.24 - 0.19 * sin(4 * t), () => {
    fill(c, "M0-22H130V0H0Z", "#2a1022");
    for (let i = 0; i < 5; i++) place(c, i * 26, 0, 1, 0, () => fill(c, "M0 0L12-22H25L13 0Z", "#fff1cb"));
  });
  face(c, 5);
}

function raptor(c: Pen, t: number, fire: boolean) {
  const wing = fade(c, fire ? "#fffb9d" : "#d7bb8a", fire ? "#e94a19" : "#36243c");
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    c.rotate((fire ? 0.54 : 0.19) * sin(t * (fire ? 4 : 2)));
    fill(c, "M0-3Q33-47 117-67L91-40L109-45L77-19L94-23L54 0L70-2L39 12L0 14Z", wing);
    fill(c, "M0 4Q36-36 87-48L65-31L74-32Q41-9 0 10Z", fire ? "#ffcb48" : "#865224");
    c.restore();
  }
  for (let i = -1; i <= 1; i++)
    place(c, 0, 14, 1, i * 0.28 + 0.13 * sin(t * 3), () => {
      fill(c, fire ? "M-9 0Q-25 42 0 99Q-3 56 12 0Z" : "M-8 0L-15 42H15L8 0Z", wing);
    });
  oval(c, 0, 5, 14, 30, wing);
  oval(c, 0, -19, 11, 13, fire ? "#ffdb57" : "#fff8eb");
  fill(c, "M5-22L20-16L5-13Z", "#ef8833");
  oval(c, 3, -22, 2, 2, "#251737");
}

function bottle(c: Pen) {
  fill(
    c,
    "M-12-60H12V-33Q34-22 34-6V47Q33 59 23 59H-23Q-34 58-34 47V-6Q-34-27-12-33Z",
    fade(c, "#eeffff", "#168aab"),
  );
  fill(c, "M-11-63H11V-51H-11Z", "#bd724d");
  fill(c, "M-27-7L21-20L30 26L-17 40Z", "#fff3bd");
  fill(c, "M-17 4L16-5L17-2L-16 7ZM-14 15L8 9L9 12L-13 18Z", "#8d6648");
  fill(c, "M-27 1Q-24-21-19-20L-24 45Z", "#ffffffaa");
}
function cloud(c: Pen) {
  const puff = fade(c, "#ffffff", "#e6bdff");
  oval(c, -34, 9, 28, 27, puff);
  oval(c, 36, 9, 27, 27, puff);
  oval(c, 0, -6, 40, 42, puff);
  oval(c, 0, 24, 44, 16, puff);
  face(c, 0);
}
function frog(c: Pen, t: number) {
  for (const x of [-27, 27]) {
    oval(c, x, 29, 22, 14, "#53c43b");
    oval(c, x, -19, 18, 21, "#baff66");
    oval(c, x, -21, 12, Math.max(1, 12 * (1 - Math.max(0, cos(t * 3)) ** 90)), "#fffbd7");
    oval(c, x, -20, 6, 8, "#182137");
  }
  oval(c, 0, 7, 45, 28, fade(c, "#ceff56", "#60d131"));
  oval(c, 0, 26, 24, 14, "#e6ff91");
  fill(c, "M-14 3Q0 11 14 3Q0 22-14 3", "#522248");
  fill(c, "M0 10Q13 14 16 6Q22 20 0 10Z", "#ff4e8e");
}
function gem(c: Pen, t: number) {
  for (let i = 0; i < 6; i++) {
    const a = t + (i * PI) / 3;
    if (cos(a) < 0) continue;
    c.beginPath();
    c.moveTo(0, -76);
    c.lineTo(53 * sin(a - PI / 6), -10);
    c.lineTo(0, 70);
    c.lineTo(53 * sin(a + PI / 6), -10);
    c.closePath();
    c.fillStyle = fade(c, ["#80fff9", "#ab85ff", "#ffe2ff"][i % 3], "#5e31bc");
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = "#f2eaff";
    c.stroke();
  }
}
export function mascot(c: Pen, g: Extra, t: number, hit: number) {
  switch (g) {
    case "bollywood":
      return slate(c, t);
    case "hollywood":
      return raptor(c, t, true);
    case "general_current_affairs":
      return bottle(c);
    case "sitcoms":
      return cloud(c);
    case "slangs":
      return frog(c, t);
    case "geography":
      return raptor(c, t, false);
    case "maths":
      return gem(c, t);
  }
}

export function perform(
  c: Pen,
  g: Extra,
  t: number,
  hit: number,
  pointer: { x: number; y: number },
  v: View,
  hits: Target[],
  map?: Uint32Array,
) {
  const scene = v.selected < 0 && g === "hollywood" ? Math.floor(t / 3) % 4 : Math.max(0, v.selected);
  const pick = (id: number, x: number, y: number, r = 60) => hits.push({ id, x, y, r });
  const line = (color: string, w: number, ...coords: number[]) => {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = "round";
    for (let i = 0; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
    c.stroke();
  };
  const cx = 430;
  if (g === "bollywood") {
    for (let i = 0; i < 3; i++) {
      const phase = (t * 0.47 + i / 3) % 1;
      c.globalAlpha = 1 - phase;
      for (let j = 0; j < 24; j++)
        oval(
          c,
          260 + i * 175 + cos((j * turn) / 24) * phase * 118,
          90 + sin((j * turn) / 24) * phase * 118 + phase * 32,
          3,
          3,
          "#ffe4a1",
        );
    }
    c.globalAlpha = 1;
    for (let i = 0; i < 40; i++) {
      const burst = hit < 1.4;
      place(
        c,
        burst ? cx + cos(i * 2.4) * hit * 230 : (i * 121) % 860,
        burst ? 246 + sin(i * 2.4) * hit * 175 + hit * hit * 40 : (i * 57 + t * 72) % 470,
        1,
        t + i,
        () => oval(c, 0, 0, 4, 9, i % 2 ? "#ff9d22" : "#ff658f"),
      );
    }
  } else if (g === "hollywood") {
    // Original credit typography. Keep the text inside the frame, clear of the explorer controls.
    for (const side of [-1, 1]) {
      const target = cx + v.pan * 135 + pointer.x * 228 + side * 135 * sin(t * 0.65);
      const beam = c.createLinearGradient(0, 0, 0, 470);
      beam.addColorStop(0, "#fff5ad00");
      beam.addColorStop(1, "#ffeab58a");
      c.beginPath();
      c.moveTo(cx + side * 365, 470);
      c.lineTo(target - 110, 0);
      c.lineTo(target + 110, 0);
      c.fillStyle = beam;
      c.fill();
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    for (let i = 0; i < 4; i++) {
      const y = 82 + 82 * i;
      const active = scene === i;
      const gold = active ? "#ffe5a2" : "#ba985e";
      line(gold, 1.2, 110, y - 41, 750, y - 41);
      for (const side of [-1, 1]) {
        const x = 430 + side * 183;
        pick(i, x, y, 72);
        c.font = "600 37px Georgia, serif";
        c.shadowColor = active ? "#e8ac4a99" : "#030519";
        c.shadowBlur = active ? 16 : 5;
        c.fillStyle = active ? "#ffedae" : "#fffbf0";
        c.fillText(studios[i * 2 + (side === 1 ? 1 : 0)], x, y, 318);
        c.shadowBlur = 0;
      }
      place(c, 430, y, active ? 1.4 : 0.75, PI / 4, () => fill(c, "M-5-5H5V5H-5Z", gold));
    }
    line("#dabe7a", 1.2, 110, 369, 750, 369);
  } else if (g === "general_current_affairs") {
    globe(c, t, v, hits, map, true);
    for (let i = 0; i < 3; i++) {
      const angle = (i * turn) / 3 + t * 0.45;
      const focus = v.selected === i;
      const x = 430 + cos(angle) * 237 + v.pan * 107,
        y = 222 + sin(angle) * 111;
      pick(i, x, y, 90);
      place(c, x, y, focus ? 1.24 : 0.88, 0.12 * sin(angle * 2), () => {
        fill(c, "M-97-58H97V58H-97Z", "#fff4d8");
        c.fillStyle = "#102337";
        c.font = "bold 19px Georgia";
        c.textAlign = "center";
        c.fillText(program.general_current_affairs.items[i][0], 0, -26);
        for (let j = 0; j < 4; j++) line("#687886", 4, -73, j * 14 - 8, j === 3 ? 17 : 74, j * 14 - 8);
      });
    }
  } else if (g === "sitcoms") {
    for (let i = 0; i < 4; i++) {
      const x = 24 + i * 203 + v.pan * 10;
      c.fillStyle = ["#69254be6", "#1a2d53de", "#674163eb", "#332550ed"][i];
      c.fillRect(x, 67, 202, 308);
      c.fillStyle = "#ffc973";
      c.fillRect(x, 66, 202, 6);
      for (let j = 0; j < 5; j++) oval(c, x + 24 + 38 * j, 82 + 2 * sin(t + j), 3, 4, "#fff8ce");
    }
    line("#6e4339", 18, 33, 370, 830, 370);
    for (let i = 0; i < 5; i++) {
      const x = [185, 290, 433, 621, 750][i] + v.pan * 56,
        y = [316, 312, 173, 273, 315][i];
      pick(i, x, y, i === 2 || i === 3 ? 90 : 52);
      place(
        c,
        x,
        y + (i === scene ? 11 * sin(t * 5) : 3 * sin(t + i)),
        i === scene ? 1.14 : 1,
        0.035 * sin(t * 3 + i),
        () => {
          if (i === 0) {
            fill(c, "M-89-68Q0-110 89-68V32H-89Z", "#f7833b");
            fill(c, "M-107-25H-74V0H74V-25H107V44H-107Z", "#ac3653");
          }
          if (i === 1) {
            oval(c, 0, 13, 49, 12, "#87462d");
            line("#6b402b", 10, 0, 18, 0, 52);
            fill(c, "M-19-38H19V3H-19Z", "#fff8d4");
            line("#fff7ef", 3, 0, -43, 7 * sin(5 * t), -62, 0, -76);
          }
          if (i === 2) {
            fill(c, "M-100-66H100V66H-100Z", "#fffcdf");
            line("#273662", 4, -64, 16, -23, -37, 17, 41, 61, -19);
            oval(c, 47, 16, 10, 10, "#ff7461");
          }
          if (i === 3) {
            fill(c, "M-53-99H53V83H-53Z", "#76ede5");
            line("#345065", 5, -53, -32, 53, -32);
            line("#345065", 6, -35, -8, -35, 31);
            oval(c, 20, -61, 11, 10, "#ef585c");
          }
          if (i === 4) {
            line("#562038", 15, -63, 20, 60, 20);
            line("#ec4247", 17, -30, 10, 31, i === scene ? 6 + 12 * cos(t * 7) : -12);
          }
        },
      );
    }
  } else if (g === "slangs") {
    for (let i = 0; i < 14; i++) {
      line("#bb5bfa97", 2, 430 + (i - 7) * 32, 240, 430 + (i - 7) * 99, 470);
      const y = 240 + ((i * 22 + t * 36) % 230);
      line("#bcff7d88", 1, 0, y, 860, y);
    }
    const move = scene % 3;
    for (let i = 0; i < 6; i++) {
      const x = 105 + i * 130;
      pick(i, x, 393, 66);
      place(c, x, 393, 1, 0, () => {
        fill(c, "M-53-40H53L65 40H-65Z", scene === i ? "#ccff53" : "#321454");
        c.textAlign = "center";
        c.font = "bold 19px system-ui";
        c.fillStyle = i === scene ? "#131426" : "white";
        c.fillText(program.slangs.items[i][0], 0, 7);
      });
    }
    for (let i = 0; i < 3; i++) {
      const a = t * 5 + i * 0.73,
        s = sin(a),
        tone = ["#ff6ea9", "#c7ff58", "#53edff"][i];
      place(
        c,
        230 + i * 197 + 24 * s + v.pan * 63,
        231 + 14 * cos(a * 2),
        i === 1 ? 1.1 : 0.87,
        0.12 * s,
        () => {
          oval(c, 0, -85, 24, 25, tone);
          line(tone, 43, 0, -44, 0, 21);
          for (const d of [-1, 1]) {
            line(
              tone,
              16,
              d * 13,
              -49,
              d * 51,
              -51 + 28 * s,
              d * (move === 1 ? 19 : 79),
              move === 2 ? -129 + 17 * s : -52 + 61 * s * d,
            );
            line(tone, 19, d * 10, 16, d * 33 + 18 * s, 58, d * 50 + 22 * s, 100 - 33 * Math.max(0, s * d));
          }
        },
      );
    }
  } else if (g === "geography") {
    globe(c, t, v, hits, map);
  } else {
    c.beginPath();
    for (let x = 0; x <= (t % 6 < 4 ? (t % 6) / 4 : 1) * 860; x += 3)
      c.lineTo(x, 228 + sin(x * (0.02 + v.pan * 0.012) + t) * 78 * v.zoom);
    c.strokeStyle = "#fff4be";
    c.lineWidth = 4;
    c.stroke();
    pick((scene + 1) % 5, 430, 226, 120);
    const split = hit < 2 ? Math.min(1, hit * 4, (2 - hit) * 3) : 0;
    for (let i = 0; i < 3; i++)
      place(
        c,
        cx + (i - 1) * (63 + 75 * split),
        208 + 22 * cos(t * 2 + i),
        i === 1 ? 1.45 - split * 0.65 : 0.64,
        t * 0.45 + i * 0.4,
        () => gem(c, t + i),
      );
    for (let j = 0; j < 125; j++) {
      const a = t * 2 - j * 0.065,
        r = 145 - j * 0.81;
      const x = cx + r * cos(a),
        y = 224 + 0.76 * r * sin(a);
      oval(c, x, y, 6 - j * 0.04, 6 - j * 0.04, "#acfffa");
      if (!j) {
        oval(c, x, y, 12, 10, "#edffff");
        oval(c, x + 3, y - 2, 2, 2, "#282055");
      }
    }
  }
}

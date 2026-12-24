import { planetColours, type Target, type View } from "./fieldGuide";
type C = CanvasRenderingContext2D;
const { sin, cos, PI } = Math,
  tau = 2 * PI;
function oval(
  c: C,
  x: number,
  y: number,
  r: number,
  h: number,
  color: string | CanvasGradient,
  rotation = 0,
) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, h, rotation, 0, tau);
  c.fill();
}
function stroke(c: C, color: string, size: number, ...points: number[]) {
  c.beginPath();
  c.lineWidth = size;
  c.strokeStyle = color;
  c.lineCap = "round";
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.stroke();
}
function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  oval(c, x, y, r, r, g);
}
export function solar(c: C, t: number, v: View, hits: Target[]) {
  const tilt = 0.59 + v.pan * 0.31;
  const sun = c.createRadialGradient(422, 210, 0, 430, 225, 27);
  sun.addColorStop(0, "#fff");
  sun.addColorStop(0.78, "#ffdc67");
  sun.addColorStop(1, "#f77b26");
  glow(c, 430, 225, 103 + 5 * sin(t * 3), "#ffac42");
  oval(c, 430, 225, 27, 27, sun);
  const bodies = planetColours.map((color, i) => {
    const a = (t * 1.38) / (1 + i * 0.44) + i * 2.37 + 0.7,
      d = 55 + i * 38;
    c.strokeStyle = i === v.selected ? "#c1ffff" : "#c0efff65";
    c.lineWidth = i === v.selected ? 2.5 : 1.1;
    c.beginPath();
    c.ellipse(430, 225, d, d * tilt, 0, 0, tau);
    c.stroke();
    return {
      i,
      color,
      a,
      x: 430 + d * cos(a),
      y: 225 + d * tilt * sin(a),
      r: [8, 13, 14, 10, 31, 24, 18, 17][i],
    };
  });
  for (const { i, color, a, x, y, r } of bodies.sort((a, b) => a.y - b.y)) {
    hits.push({ x, y, id: i, r: r + 12 });
    glow(c, x, y, r * (i === v.selected ? 2.7 : 1.55), color + "aa");
    const shade = c.createRadialGradient(x - r * 0.45 * cos(a), y - r * 0.45 * sin(a), 1, x, y, r);
    shade.addColorStop(0, "#fff7da");
    shade.addColorStop(0.42, color);
    shade.addColorStop(1, "#110d31");
    oval(c, x, y, r, r, shade);
    c.save();
    c.clip();
    if (i === 4 || i === 5 || i === 2)
      for (let j = -3; j <= 3; j++)
        oval(
          c,
          x + r * sin(j + t * 0.5),
          y + j * r * 0.28,
          i === 2 ? r * 0.5 : r * 2,
          r * 0.085,
          i === 2 ? "#75dc87a1" : j % 2 ? "#fff7dc54" : "#6e251978",
          -0.06,
        );
    c.restore();
    if (i === 5 || i === 6) {
      c.beginPath();
      c.ellipse(x, y, r * 1.65, r * 0.36, i === 5 ? -0.28 : 1.35, -0.45, PI + 0.45);
      c.lineWidth = i === 5 ? 5 : 2;
      c.strokeStyle = "#ffecc0";
      c.stroke();
    }
    if (i > 1) oval(c, x + (r + 8) * cos(a * 5), y + (r + 8) * sin(a * 5), 3, 3, "#eeeaff");
  }
  const x = 910 - ((t * 191 + 237) % 1100),
    y = 217 - x * 0.22;
  for (let j = 0; j < 40; j++) oval(c, x + j * 4, y - j * 0.88, 4 - j * 0.09, 3 - j * 0.07, "#9affff60");
  glow(c, x, y, 21, "#b3ffff");
  oval(c, x, y, 4, 4, "white");
}
const ink = "#251923",
  honey = "#f4ad4f";
function mammal(c: C, id: number, t: number) {
  const elephant = id === 0,
    giraffe = id === 1,
    zebra = id === 2;
  const fur = ["#a998a0", honey, "#fff3d3", "#e49842"][id];
  const leg = elephant ? 47 : giraffe ? 77 : 46;
  const step = sin(t),
    walk = elephant || zebra;
  const bodyY = -leg + (walk ? 3 * cos(t * 2) : id === 3 ? 9 * sin(t) : 1);
  oval(c, 0, 1, 65, 7, "#190e2466");
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const phase = t + (side === 1 ? PI : 0) + end * 0.58;
      const x = end * 30,
        y = bodyY + 6,
        dx = walk ? 18 * sin(phase) : id === 3 ? end * 18 : 0;
      const foot = walk ? -11 * Math.max(0, cos(phase)) : 0;
      const tone = side === 1 ? fur : elephant ? "#756879" : "#99572e";
      stroke(c, tone, elephant ? 15 : 8, x, y, x + dx * 0.42 + end * 5, (y + foot) * 0.52, x + dx, foot);
      stroke(c, ink, 4, x + dx - 2, foot, x + dx + 5, foot);
    }
  c.translate(0, bodyY);
  stroke(c, fur, 4, -38, 0, -58, 9, -64, 23 + step * 8);
  oval(c, -64, 23 + step * 8, 4, 6, ink);
  const h = elephant ? 35 : 22;
  oval(c, 0, 0, 48, h, fur);
  c.save();
  c.clip();
  if (zebra) for (let i = -5; i <= 5; i++) stroke(c, ink, 5, i * 9, -23, i * 8 - 5, 1, i * 9, 24);
  if (giraffe) for (let i = 0; i < 12; i++) oval(c, i * 7 - 40, 12 * sin(i * 4), 6, 6, "#8e451e");
  c.restore();
  c.translate(32, -9);
  if (elephant) {
    oval(c, 17, -4, 30, 28, fur);
    stroke(c, fur, 12, 38, 0, 44, 32, 59, 38 + step * 6, 66, 28 + step * 8);
    stroke(c, "#fff2d6", 4, 25, 12, 44, 24, 53, 20);
    oval(c, 1, 1, 20, 28, "#847784", 0.2 * step);
  } else {
    if (giraffe || zebra) {
      c.rotate(0.19 * sin(t) + 0.31);
      const neck = giraffe ? 90 : 28;
      stroke(c, zebra ? ink : "#844023", 7, -8, 0, -8, -neck);
      stroke(c, fur, 18, 1, 0, 1, -neck);
      if (giraffe) for (let i = 0; i < 6; i++) oval(c, 0, -14 * i, 6, 5, "#9e4826");
      c.translate(0, -neck);
    } else oval(c, 6, 0, 29, 31, "#894022");
    oval(c, 8, -13, 5, 10, fur, -0.5);
    oval(c, 12, 0, 19, 15, fur);
    oval(c, 27, 6, 9, 7, zebra ? ink : "#ffe2a1");
    if (giraffe) stroke(c, "#783924", 4, 14, -8, 14, -25);
  }
  oval(c, elephant ? 30 : 17, -4, 2.6, 2.6, ink);
}
export function safari(c: C, t: number, hits: Target[]) {
  const river = c.createLinearGradient(0, 390, 0, 470);
  river.addColorStop(0, "#78bfac00");
  river.addColorStop(0.46, "#388988ba");
  river.addColorStop(1, "#12344415");
  c.fillStyle = river;
  c.fillRect(0, 388, 860, 82);
  for (let i = 0; i < 42; i++) {
    const x = (i * 199 + t * 24) % 860,
      y = 412 + (i % 11) * 4;
    stroke(c, "#fff5b078", 1.6, x, y, x + 16 + 10 * sin(t + i), y);
  }
  function at(id: number, x: number, y: number, size: number, fn: () => void, offset = 0) {
    hits.push({ id, x, y: y + offset * size, r: Math.abs(size) * 52 });
    c.save();
    c.translate(x, y);
    c.scale(size, Math.abs(size));
    fn();
    c.restore();
  }
  hits.push({ id: 1, x: 700 + 19 * sin(t * 1.6), y: 109, r: 48 });
  at(1, 645, 322, 1.23, () => mammal(c, 1, t * 1.6), -99);
  at(0, ((t * 44 + 292) % 1060) - 100, 319, 1.28, () => mammal(c, 0, t * 2.55), -48);
  at(
    2,
    942 - ((t * 75 + 380) % 1040),
    363,
    0.85,
    () => {
      c.scale(-1, 1);
      mammal(c, 2, t * 4.2);
    },
    -45,
  );
  at(3, 757, 390, 0.93, () => mammal(c, 3, t * 1.5), -46);
  const mx = 225 + 88 * sin(t * 1.5),
    my = 105 + 37 * cos(t * 3);
  stroke(c, "#614226", 4, 225, 0, mx, my);
  at(4, mx, my, 0.7, () => {
    stroke(c, ink, 6, -18, 18, -39, 40, -49, 9, -39, 2);
    oval(c, 0, 19, 18, 23, "#60321e");
    oval(c, 0, -5, 21, 19, "#643320");
    oval(c, 2, -3, 15, 13, "#f0ab69");
    for (const s of [-1, 1]) {
      oval(c, 7 * s, -7, 2, 3, ink);
      stroke(c, "#723921", 7, 8 * s, 31, 23 * s + sin(t * 3) * 10, 45);
    }
  });

  function flock(x: number, y: number, i: number) {
    stroke(c, "#ffebac", 3, x - 12, y + 9 * sin(t * 6 + i), x, y, x + 12, y + 9 * sin(t * 6 + i));
  }
  for (let i = 0; i < 7; i++) {
    const x = ((t * 65 + 378 + i * 31) % 900) - 20,
      y = 68 + Math.abs(i - 3) * 14 + 8 * sin(t + i);
    hits.push({ x, y, r: 22, id: 5 });
    flock(x, y, i);
  }
  const p = (t * 0.55) % 1;
  at(6, 245 + p * 165, 432 - 65 * 4 * p * (1 - p), 0.6, () => {
    c.rotate(Math.atan(3 * p - 1.5));
    oval(c, 0, 0, 23, 11, honey);
    oval(c, -23, 0, 5, 13, "#d56f31");
    oval(c, 13, -2, 2, 2, ink);
  });
}

export function premiere(c: C, t: number, v: View) {
  for (const x of [116, 744]) {
    c.save();
    c.translate(x, 104);
    c.scale(0.63, 0.63);
    c.rotate(t * 0.42);
    oval(c, 0, 0, 70, 70, "#ffbc5877");
    oval(c, 0, 0, 65, 65, "#512139aa");
    for (let i = 0; i < 6; i++) {
      c.rotate(PI / 3);
      oval(c, 0, 39, 16, 16, "#ffc557bb");
    }
    oval(c, 0, 0, 11, 11, honey);
    c.restore();
  }
  for (let i = 0; i < 23; i++) {
    const x = 12 + i * 38,
      y = 17 + 36 * sin((i * PI) / 22);
    if (v.lit) glow(c, x, y, 24, "#ff9923");
    oval(c, x, y, 6, 8, v.lit ? "#fffacd" : "#683547");
  }
  for (let i = 0; i < 120; i++) {
    const y = (i * 173 + t * 310) % 480,
      x = (i * 113 - y * 0.23) % 890;
    stroke(c, "#d3efff64", 1, x, y, x - 4, y + 17);
  }
  for (let i = 0; i < 2; i++) {
    const x = ((t * (83 + i * 19) + 389 + i * 514) % 1100) - 110;
    c.save();
    c.translate(x, 419 + 25 * i + 2 * sin(t * 13));
    c.scale(i ? 0.62 : 0.48, i ? 0.62 : 0.48);
    oval(c, 0, 7, 94, 8, "#220a2188");
    for (const j of [-53, 52]) {
      oval(c, j, -5, 16, 16, ink);
      oval(c, j, -5, 8, 8, "#dfb897");
    }
    c.fillStyle = ink;
    c.beginPath();
    c.roundRect(-76, -94, 126, 66, [23, 29, 0, 0]);
    c.fill();
    c.fillStyle = "#8ed2bf";
    c.fillRect(-52, -79, 46, 39);
    c.fillRect(3, -79, 36, 39);
    c.fillStyle = "#187669";
    c.fillRect(-76, -38, 147, 25);
    stroke(c, honey, 10, -70, -39, 65, -39, 51, -74);
    oval(c, 68, -29, 6, 9, "#fffcd8");
    glow(c, 75, -29, 29, "#ffcf65");
    c.restore();
  }
  for (let i = 0; i < 25; i++) {
    const x = i * 37 + v.pan * 36,
      y = 462 - 12 * cos(i * 1.1 + t);
    for (let k = 0; k < 7; k++)
      oval(c, x + 10 * cos((k * 6.28) / 7), y + 10 * sin((k * 6.28) / 7), 8, 8, i % 2 ? "#ee6518" : honey);
    oval(c, x, y, 7, 7, "#ffdf5a");
  }
}

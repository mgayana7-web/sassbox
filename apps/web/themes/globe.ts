import type { View, Target } from "./fieldGuide";
const { sin, cos, PI } = Math;
const size = 256;
let source: Promise<Uint32Array> | undefined;
export function earthMap() {
  if (!source)
    source = (async () => {
      const map = new Image();
      map.src = "/worlds/earth.webp";
      await map.decode();
      const temp = document.createElement("canvas");
      temp.width = 1024;
      temp.height = 512;
      const c = temp.getContext("2d")!;
      c.drawImage(map, 0, 0);
      return new Uint32Array(c.getImageData(0, 0, 1024, 512).data.buffer);
    })().catch(() => {
      source = undefined;
      return new Uint32Array();
    });
  return source;
}
// Inverse orthographic projection. Cache latitude rows and longitude offsets once.
let sphere: ReturnType<typeof build>;
function build() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const frame = ctx.createImageData(size, size),
    pixels = new Uint32Array(frame.data.buffer);
  const indices: number[] = [],
    rows: number[] = [],
    columns: number[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const v = (y - 127.5) / 128,
        u = (x - 127.5) / 128;
      if (u * u + v * v > 1) continue;
      indices.push(y * size + x);
      rows.push(Math.floor(256 + (Math.asin(v) * 512) / PI) * 1024);
      columns.push(Math.floor(512 + (Math.atan2(u, Math.sqrt(1 - u * u - v * v)) * 512) / PI));
    }
  return { canvas, ctx, frame, pixels, indices, rows, columns };
}
export function globe(
  c: CanvasRenderingContext2D,
  t: number,
  v: View,
  hits: Target[],
  map?: Uint32Array,
  news = false,
) {
  const r = news ? 129 : 144 * v.zoom;
  const rotation = t * 0.19 + PI * v.pan;
  c.save();
  c.translate(430, 210);
  c.fillStyle = "#12689e";
  c.shadowColor = "#5cf1ff";
  c.shadowBlur = 25;
  c.beginPath();
  c.arc(0, 0, r, 0, 2 * PI);
  c.fill();
  c.shadowBlur = 0;
  c.save();
  c.clip();
  if (map?.length) {
    const { canvas, ctx, frame, pixels, indices, rows, columns } = (sphere ??= build());
    const shift = Math.floor((rotation * 512) / PI);
    for (let i = 0; i < indices.length; i++)
      pixels[indices[i]] = map[rows[i] + ((columns[i] + shift) & 1023)];
    ctx.putImageData(frame, 0, 0);
    c.drawImage(canvas, -r, -r, r * 2, r * 2);
  }
  const shade = c.createRadialGradient(-r * 0.4, -r * 0.4, 5, 0, 0, r * 1.08);
  shade.addColorStop(0, v.lit ? "#ffffff28" : "#040d35a0");
  shade.addColorStop(0.8, v.lit ? "#01183846" : "#050927da");
  shade.addColorStop(1, "#89fffe");
  c.fillStyle = shade;
  c.fillRect(-r, -r, r * 2, r * 2);
  if (!news) {
    for (const [id, long, lat] of [
      [0, 31, 31],
      [1, 139, 36],
      [2, 0, 0],
    ]) {
      const a = (long * PI) / 180 - rotation,
        b = (lat * PI) / 180;
      if (cos(a) < 0) continue;
      const x = r * sin(a) * cos(b),
        y = -r * sin(b);
      c.fillStyle = "#fff9bd";
      c.beginPath();
      c.arc(x, y, 7, 0, 2 * PI);
      c.fill();
      hits.push({ x: x + 430, y: y + 210, r: 19, id });
    }
    if (v.weather === "Clouds")
      for (let i = 0; i < 38; i++) {
        c.fillStyle = "#ffffff65";
        c.beginPath();
        c.ellipse(((i * 91 + t * 12) % (2 * r)) - r, r * sin(i * 81), 34, 12, 0.28, 0, PI * 2);
        c.fill();
      }
  }
  c.restore();
  c.rotate(-0.36);
  c.strokeStyle = "#afffee90";
  c.beginPath();
  c.ellipse(0, 0, r + 72, r * 0.62, 0, 0, PI);
  c.stroke();
  c.translate((r + 72) * cos(t), r * 0.62 * sin(t));
  c.fillStyle = "#67bbff";
  c.fillRect(-34, -8, 68, 16);
  c.fillStyle = "white";
  c.fillRect(-8, -12, 16, 24);
  c.restore();
  if (news) return;
  const zone = Math.max(0, v.selected);
  c.fillStyle = zone === 0 ? "#56834d" : "#243c54";
  c.fillRect(0, 398, 860, 72);
  for (let j = 0; j < 12; j++) {
    c.fillStyle = zone === 0 ? "#acc361" : "#dcebf0";
    c.fillRect(j * 80, 432, zone === 0 ? 75 : 34, 4);
  }
  if (zone < 2)
    for (let j = 0; j < (zone ? 6 : 1); j++) {
      const x = ((t * (zone ? 105 : 48) + j * 161 + 300) % 1000) - 70;
      c.fillStyle = j % 2 ? "#fe8133" : "#ffd272";
      c.fillRect(x, 409, 59, 18);
      c.fillRect(x + 10, zone ? 396 : 378, 27, zone ? 17 : 32);
      c.fillStyle = "#132134";
      for (const dx of [10, 48]) {
        c.beginPath();
        c.arc(x + dx, 429, !zone && dx === 10 ? 17 : 9, 0, PI * 2);
        c.fill();
      }
    }
  if (v.weather === "Rain" || v.weather === "Snow")
    for (let i = 0; i < 145; i++) {
      const snow = v.weather === "Snow";
      c.fillStyle = "#ddf8ffb0";
      c.fillRect(
        (i * 97 + 14 * sin(t + i)) % 860,
        (i * 115 + t * (snow ? 37 : 280)) % 470,
        snow ? 5 : 2,
        snow ? 5 : 15,
      );
    }
}

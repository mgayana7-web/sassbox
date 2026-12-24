import type { Target, View } from "./fieldGuide";
import { studios } from "./program";

type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
function disc(c: Pen, x: number, y: number, r: number, ink: string | CanvasGradient) {
  c.fillStyle = ink;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function halo(c: Pen, x: number, y: number, r: number, color: string) {
  const gradient = c.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "#ffaa3200");
  disc(c, x, y, r, gradient);
}
function brass(c: Pen, y: number, h: number) {
  const metal = c.createLinearGradient(0, y, 0, y + h);
  ["#9a5822", "#ffe7a3", "#fffdeb", "#d8a754", "#96511c", "#ffe69d"].forEach((v, i) =>
    metal.addColorStop(i / 5, v),
  );
  return metal;
}
function reel(c: Pen, x: number, y: number, r: number, angle: number) {
  c.save();
  c.translate(x, y);
  c.scale(r / 100, r / 100);
  const rim = brass(c, -100, 200);
  disc(c, 0, 4, 103, "#27180e");
  disc(c, 0, 0, 100, rim);
  disc(c, 0, 0, 95, "#563720");
  disc(c, 0, 0, 90, rim);
  c.rotate(angle);
  for (let i = 0; i < 6; i++) {
    c.rotate(tau / 6);
    disc(c, 0, -58, 25, "#fff3be");
    disc(c, 0, -60, 25, "#301d13");
    disc(c, 0, -57, 21, "#0d101e");
    disc(c, 17, -29, 3, "#48240c");
  }
  disc(c, 0, 0, 25, "#6f441c");
  disc(c, 0, 0, 19, rim);
  disc(c, 0, 0, 9, "#130e13");
  c.restore();
}

export function projection(c: Pen, t: number, v: View, mouse: { x: number; y: number }, hits: Target[]) {
  const scene = v.selected < 0 ? Math.floor(t / 3.6) % 4 : v.selected;
  const x = 435 + 42 * v.pan + mouse.x * 17,
    y = 201 + mouse.y * 10;
  const cycle = v.selected < 0 ? (t % 3.6) / 3.6 : 0.5;
  const shutter = v.selected < 0 && t > 1 ? Math.max(0, 1 - Math.min(cycle, 1 - cycle) * 19) : 0;
  const flare = 170 + Math.sin(t * 1.6) * 23;
  // The beam follows the lamp and the projection screen on independent planes.
  c.save();
  c.translate(0, Math.sin(t) * 3);
  const beam = c.createLinearGradient(175, 260, 740, 180);
  beam.addColorStop(0, "#fff4c2ce");
  beam.addColorStop(0.35, "#ffce7845");
  beam.addColorStop(1, "#ffc57900");
  c.fillStyle = beam;
  c.beginPath();
  c.moveTo(168, 231);
  c.lineTo(x + 330, y - 158);
  c.lineTo(x + 330, y + 163);
  c.lineTo(168, 270);
  c.fill();
  c.restore();
  for (let i = 0; i < 62; i++) {
    const dx = (i * 61 + t * (18 + (i % 11))) % 810,
      dy = 225 + 137 * Math.sin(i * 0.78 + t * 0.43);
    disc(c, dx, dy, 1 + (i % 3) * 0.43, "#ffde8877");
  }
  c.save();
  c.translate(x + 63, y);
  const w = 277,
    h = 135;
  c.shadowColor = "#02020e";
  c.shadowBlur = 23;
  c.fillStyle = brass(c, -h, 2 * h);
  c.beginPath();
  c.roundRect(-w, -h, w * 2, h * 2, 16);
  c.fill();
  c.shadowBlur = 0;
  const velvet = c.createRadialGradient(mouse.x * 104, -15, 6, 0, 0, 299);
  velvet.addColorStop(0, "#223756");
  velvet.addColorStop(1, "#060815");
  c.fillStyle = velvet;
  c.beginPath();
  c.roundRect(-w + 5, -h + 5, 2 * w - 10, 2 * h - 10, 12);
  c.fill();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 25; i++) {
      const dx = -251 + i * 21;
      disc(c, dx, s * 119, 3.1, "#f9d991");
      halo(c, dx, s * 119, 9, "#ffb8467a");
    }
  }
  c.save();
  c.beginPath();
  c.rect(-w + 8, -111 * (1 - shutter), 2 * w - 16, 222 * (1 - shutter));
  c.clip();
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "#ebd19c";
  c.font = "600 19px system-ui";
  c.fillText("S T U D I O   •   0" + (scene + 1) + "   /   0 4", 0, -82);
  c.fillStyle = brass(c, -53, 120);
  c.font = "bold 52px Georgia, serif";
  c.fillText(studios[scene * 2], 0, -25, 500);
  c.fillText(studios[scene * 2 + 1], 0, 50, 500);
  c.fillStyle = "#ffe4a5";
  c.fillRect(-70, 10, 140, 1);
  c.restore();
  c.restore();
  // Moving celluloid with registration holes and four selectable frames.
  c.save();
  c.translate(450, 373);
  c.fillStyle = "#0a0c15";
  c.fillRect(-281, -26, 562, 52);
  for (let i = 0; i < 37; i++)
    for (const s of [-1, 1]) {
      c.fillStyle = "#caae78";
      c.fillRect(-280 + i * 15 + ((t * 44) % 15), s * 20 - 2, 8, 5);
    }
  for (let i = 0; i < 4; i++) {
    const px = (i - 1.5) * 137;
    c.fillStyle = i === scene ? "#ffdc86" : "#352e29";
    c.fillRect(px - 64, -14, 128, 28);
    c.fillStyle = i === scene ? "#211505" : "#fff3d8";
    c.font = "bold 21px system-ui";
    c.textAlign = "center";
    c.fillText("0" + (i + 1), px, 7);
    hits.push({ x: 450 + px, y: 373, id: i, r: 60 });
  }
  c.restore();
  c.save();
  c.translate(-mouse.x * 8, mouse.y * -7);
  c.fillStyle = brass(c, 160, 160);
  c.fillRect(35, 165, 108, 147);
  c.fillStyle = "#181623";
  c.fillRect(42, 172, 94, 130);
  for (let j = 0; j < 7; j++) {
    c.fillStyle = "#947146";
    c.fillRect(53, 220 + j * 8, 53, 3);
  }
  c.fillStyle = brass(c, 223, 59);
  c.fillRect(137, 231, 31, 34);
  c.fillRect(163, 222, 13, 54);
  reel(c, 69, 142, 59, -t * 1.32);
  reel(c, 182, 119, 62, t * 1.18);
  halo(c, 177, 249, flare * 0.45, "#ffd061ba");
  disc(c, 177, 249, 6, "#fffce2");
  c.restore();
  hits.push({ x: 112, y: 159, id: (scene + 1) % 4, r: 112 }, { x: x + 63, y, id: (scene + 1) % 4, r: 155 });
}

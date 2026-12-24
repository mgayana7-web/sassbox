import { useEffect, useRef, useState } from "react";
import type { QuizGenre } from "@sassbox/shared";

// Synthesised in the browser. Voices share the scene envelope, never the game clock.
function voice(
  bus: GainNode,
  hz: number,
  delay: number,
  length: number,
  amplitude: number,
  end = hz,
  attack = 0.012,
) {
  const ctx = bus.context;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const volume = ctx.createGain();
  osc.frequency.setValueAtTime(hz, start);
  osc.frequency.exponentialRampToValueAtTime(end, start + length);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(amplitude, start + attack);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(volume).connect(bus);
  osc.start(start);
  osc.stop(start + length + 0.02);
}

function wind(bus: GainNode, frequency: number, duration = 5) {
  const ctx = bus.context;
  const noise = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++)
    samples[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / samples.length);
  const source = ctx.createBufferSource();
  source.buffer = noise;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.value = 0.12;
  source.connect(filter).connect(gain).connect(bus);
  source.start();
}

function beat(bus: GainNode, at: number) {
  voice(bus, 165, at, 0.32, 0.105, 48);
  voice(bus, 1240, at + 0.3, 0.061, 0.024, 411);
}

function score(bus: GainNode, genre: QuizGenre) {
  if (genre === "bollywood") {
    [294, 330, 440, 494, 587, 494, 440, 330].forEach((hz, i) => {
      const at = i * 0.6;
      beat(bus, at);
      voice(bus, 315, at + 0.41, 0.12, 0.047, 136);
      for (const n of [1, 2, 3, 5]) voice(bus, hz * n * 1.014, at + 0.13, 0.72, 0.053 / n, hz * n);
    });
  } else if (genre === "hollywood") {
    for (const pitch of [130.81, 196, 261.63, 329.63, 392, 523.25])
      for (const offset of [-0.7, 0.9]) voice(bus, pitch + offset, 0.13, 4.75, 0.019, pitch - offset, 2.36);
  } else if (genre === "general_current_affairs") {
    wind(bus, 560);
    for (let i = 0; i < 20; i++)
      voice(bus, 1500 + (i % 3) * 120, 0.22 + i * 0.114 + Math.floor(i / 5) * 0.55, 0.043, 0.05, 320);
  } else if (genre === "sitcoms") {
    [98, 147, 196, 165, 131, 110, 147, 196].forEach((hz, i) => {
      voice(bus, hz * 1.12, i * 0.57, 0.4, 0.09, hz);
      voice(bus, hz * 2, i * 0.57 + 0.27, 0.105, 0.034, hz * 6);
    });
  } else if (genre === "slangs") {
    for (let i = 0; i < 8; i++) {
      beat(bus, i * 0.625);
      voice(bus, i % 4 ? 82 : 110, i * 0.625 + 0.05, 0.55, 0.084);
      for (const f of [246.94, 293.66, 369.99]) voice(bus, f, i * 0.625 + 0.16, 0.34, 0.018);
    }
  } else if (genre === "geography") {
    wind(bus, 850);
    [587, 659, 784, 880, 659].forEach((hz, i) => {
      voice(bus, hz * 0.99, i * 0.85, 0.93, 0.035, hz, 0.16);
      voice(bus, hz * 2, i * 0.85, 0.85, 0.008, hz * 2, 0.15);
    });
  } else if (genre === "maths") {
    for (let i = 0; i < 16; i++) {
      const pitch = [523, 659, 784, 988, 1175, 988, 784, 659][i % 8];
      voice(bus, pitch, i * 0.3125, 0.7, 0.036);
      voice(bus, pitch * 2.5, i * 0.3125, 0.13, 0.01);
    }
  } else if (genre === "animals") {
    wind(bus, 1120);
    for (const delay of [0.12, 0.34, 2.6, 2.86]) voice(bus, 1500, delay, 0.18, 0.016, 2460);
    for (const start of [0, 0.52, 1.1, 3.58, 4.13])
      for (const beat of [0, 0.09, 0.23]) {
        voice(bus, 165, start + beat, 0.115, 0.08, 46);
        voice(bus, 720, start + beat, 0.036, 0.018, 230);
      }
    voice(bus, 535, 1.7, 0.36, 0.055, 455, 0.09);
    voice(bus, 475, 2.12, 1.2, 0.048, 370, 0.16);
  } else if (genre === "science") {
    for (const hz of [110, 164.81, 246.94, 329.63]) voice(bus, hz, 0, 6.4, 0.03, hz * 1.004, 1.1);
    for (const offset of [0.23, 2.75])
      for (let i = 0; i < 4; i++) voice(bus, 880, offset + i * 0.22, 0.65, 0.043 / (i + 1), 854);
  } else if (genre === "animation") {
    [784, 1175, 988, 659, 880, 1319, 1175].forEach((hz, i) => {
      const at = i * 0.54 + (i > 2 ? 0.46 : 0);
      voice(bus, hz, at, 1.55, 0.052);
      voice(bus, hz * 2.01, at, 0.46, 0.012);
    });
  }
}

export function useSound(genre: QuizGenre, hidden: boolean, ambient: boolean) {
  const ctx = useRef<AudioContext | null>(null);
  const effects = useRef<GainNode | null>(null);
  const master = useRef<GainNode | null>(null);
  const [volume, setVolume] = useState(0.65);
  const [sound, setSound] = useState(false);
  function enable(on: boolean) {
    if (on && typeof AudioContext !== "undefined") {
      if (!ctx.current) {
        ctx.current = new AudioContext();
        master.current = ctx.current.createGain();
        master.current.connect(ctx.current.destination);
      }
      void ctx.current.resume();
    }
    setSound(on && !!ctx.current);
  }
  useEffect(() => {
    const out = master.current;
    if (out) out.gain.setTargetAtTime(sound && !hidden ? volume : 0, out.context.currentTime, 0.012);
  }, [sound, hidden, volume]);
  useEffect(
    () => () => {
      void ctx.current?.close();
    },
    [],
  );
  useEffect(() => {
    const audio = ctx.current;
    if (!audio) return;
    if (hidden) void audio.suspend();
    else if (sound) void audio.resume();
  }, [hidden, sound]);
  useEffect(() => {
    const audio = ctx.current;
    if (!audio || !ambient || !sound || hidden) return;
    const group = audio.createGain();
    effects.current = group;
    group.connect(master.current!);
    const bus = audio.createGain();
    bus.connect(group);
    bus.gain.setValueAtTime(0, audio.currentTime);
    bus.gain.linearRampToValueAtTime(
      location.pathname.includes("/duel/") ? 0.17 : 0.74,
      audio.currentTime + 0.6,
    );
    score(bus, genre);
    const timer = setInterval(() => score(bus, genre), 5000);
    return () => {
      clearInterval(timer);
      group.disconnect();
      effects.current = null;
    };
  }, [sound, genre, hidden, ambient, location.pathname]);
  function chime(kind: "tap" | "correct" | "wrong" | "message" | "animal" = "tap", id = 0) {
    const audio = ctx.current;
    if (!sound || !audio || hidden || !effects.current) return;
    const bus = audio.createGain();
    bus.connect(effects.current);
    setTimeout(() => bus.disconnect(), 1000);
    const hz = {
      animation: 988,
      science: 740,
      animals: 392,
      bollywood: 587,
      hollywood: 262,
      general_current_affairs: 1047,
      sitcoms: 494,
      slangs: 165,
      geography: 659,
      maths: 880,
    }[genre];
    if (kind === "animal") {
      const [from, to, len] = [
        [315, 780, 0.75],
        [115, 74, 0.45],
        [470, 760, 0.2],
        [94, 47, 0.85],
        [720, 365, 0.2],
        [1540, 2310, 0.15],
        [270, 995, 0.09],
        [290, 165, 0.28],
      ][id];
      for (let i = 0; i < (len < 0.3 ? 3 : 1); i++) {
        voice(bus, from, i * 0.24, len, 0.08, to);
        voice(bus, from * 2.01, i * 0.24, len, 0.028, to * 2);
      }
      return;
    }
    if (kind !== "tap") {
      voice(bus, hz * 0.66, 0, 0.26, 0.06);
      voice(bus, hz * (kind === "correct" ? 1.33 : kind === "wrong" ? 0.45 : 0.84), 0.12, 0.4, 0.05);
      return;
    }
    if (genre === "bollywood") voice(bus, 1780, 0, 0.046, 0.078, 106);
    if (genre === "slangs") {
      beat(bus, 0);
      for (let j = 0; j < 3; j++)
        voice(
          bus,
          [82, 392, 212, 110, 494, 263][id % 6],
          j * (0.11 + 0.04 * (id % 3)),
          0.17,
          0.062,
          72 + id * 25,
        );
    }
    if (genre === "geography") {
      if (id === 0) for (let j = 0; j < 3; j++) voice(bus, 1500, j * 0.14, 0.1, 0.022, 2300);
      if (id === 1) voice(bus, 118, 0, 0.83, 0.09, 52);
      if (id === 2 || id === 3) wind(bus, 1800, 0.9);
    }
    if (genre === "general_current_affairs") wind(bus, 2600, 0.45);
    if (genre === "sitcoms")
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++) voice(bus, 260 + 51 * j, i * 0.16 + j * 0.03, 0.14, 0.019, 154 + 38 * j);
    voice(bus, hz, 0, 0.21, 0.045, genre === "animals" ? 505 : hz);
    voice(bus, hz * 1.5, 0.09, 0.39, 0.039);
  }
  return { sound, enable, chime, volume, setVolume };
}

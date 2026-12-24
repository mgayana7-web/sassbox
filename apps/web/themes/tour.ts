import { createContext, useContext, useEffect, useState } from "react";
import type { QuizGenre } from "@sassbox/shared";
import { navigate } from "../routes";
import { reviewWorlds, themes } from "./index";
import { useSound } from "./sound";

const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const connection = (navigator as Navigator & { connection?: EventTarget & { saveData: boolean } }).connection;
const still = () => reduce.matches || !!connection?.saveData;

export function useDirector(genre: QuizGenre, signup: boolean) {
  const [posterOnly, setStill] = useState(still);
  const [hidden, setHidden] = useState(document.hidden);
  const [entered, setEntered] = useState(false);
  const [held, hold] = useState(false);
  const [editing, edit] = useState(false);
  const [paused, pause] = useState(false);
  const [sample, practice] = useState(false);
  const [pulse, setPulse] = useState(0);
  const gate = signup && !entered;
  const audio = useSound(genre, hidden, !gate);
  const next = reviewWorlds[(reviewWorlds.indexOf(genre) + 1) % reviewWorlds.length];
  const running = signup && !gate && !hidden && !held && !editing && !sample && !posterOnly && !paused;

  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    const motion = () => setStill(still());
    document.addEventListener("visibilitychange", visibility);
    reduce.addEventListener("change", motion);
    connection?.addEventListener("change", motion);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      reduce.removeEventListener("change", motion);
      connection?.removeEventListener("change", motion);
    };
  }, []);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      if (
        document.hidden ||
        document.querySelector("dialog[open], .account:focus-within") ||
        Array.from(document.querySelectorAll<HTMLInputElement>(".account input")).some((input) => input.value)
      )
        return;
      navigate("/signup/" + themes[next].slug, true);
    }, 5000);
    return () => clearTimeout(timer);
  }, [running, next]);
  useEffect(() => {
    if (!signup) {
      edit(false);
      practice(false);
      hold(false);
    }
  }, [signup]);
  function select(id: QuizGenre, manual: boolean) {
    if (manual) hold(true);
    navigate("/signup/" + themes[id].slug);
  }
  return {
    ...audio,
    signup,
    gate,
    held,
    hold,
    hidden,
    editing,
    edit,
    practice,
    posterOnly,
    next,
    select,
    paused,
    pause,
    running,
    pulse,
    interact: () => {
      setPulse((n) => n + 1);
      audio.chime();
    },
    enter: (sound: boolean) => {
      audio.enable(sound);
      setEntered(true);
    },
  };
}
export const Tour = createContext<ReturnType<typeof useDirector> | null>(null);
export const useTour = () => useContext(Tour)!;

import { useSyncExternalStore } from "react";
import type { QuizGenre } from "@sassbox/shared";
import { bySlug, themes } from "./themes";

function saved() {
  try { return bySlug(localStorage.getItem("sassbox:world") ?? ""); }
  catch { return "animation" as const; }
}
export function parseRoute(path: string) {
  const [, area, slug, screen, id] = path.split("/");
  const genre = area === "g" || area === "signup" ? bySlug(slug) : saved();
  return { area, genre, screen, id, path };
}
const subscribe = (render: () => void) => {
  window.addEventListener("popstate", render);
  return () => window.removeEventListener("popstate", render);
};
export function useRoute() {
  return parseRoute(useSyncExternalStore(subscribe, () => location.pathname));
}
export const lobby = (genre: QuizGenre) => "/g/" + themes[genre].slug;
export function remember(genre: QuizGenre) {
  try { localStorage.setItem("sassbox:world", themes[genre].slug); } catch { /* private browsing */ }
}
export function navigate(path: string, replace = false) {
  if (path === location.pathname) return;
  history[replace ? "replaceState" : "pushState"](null, "", path + location.search);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
export async function preload(genre: QuizGenre) {
  const poster = themes[genre].poster;
  if (!poster) return;
  const image = new Image();
  image.src = poster;
  await Promise.race([image.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 900))]);
}
let choice = 0;
window.addEventListener("popstate", () => choice++);
export async function chooseWorld(genre: QuizGenre, signup = false) {
  const token = ++choice;
  await preload(genre);
  if (token === choice) navigate(signup ? "/signup/" + themes[genre].slug : lobby(genre));
}
document.documentElement.dataset.theme = themes[parseRoute(location.pathname).genre].slug;

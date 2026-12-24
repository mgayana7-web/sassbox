import { QuizGenre } from "@sassbox/shared";

function world(
  slug: string,
  name: string,
  tagline: string,
  bg: string,
  accent: string,
  particles: string,
  projectionist: [string, string],
) {
  const path = "/worlds/" + slug;
  return {
    slug,
    name,
    tagline,
    particles,
    stickerPack: slug,
    projectionist,
    loading: "Entering " + name + "…",
    poster: path + ".webp",
    video: { webm: path + ".webm", mp4: path + ".mp4" },
    colors: {
      bg,
      accent,
      surface: "color-mix(in srgb, " + bg + " 89%, white 11%)",
      border: accent + "54",
      "accent-hover": "color-mix(in srgb, " + accent + ", white 25%)",
      "on-accent": "#10101b",
      text: "#fffaf3",
      muted: "#dcd9e5",
    },
  };
}

export const themes = {
  animation: world(
    "animated-films",
    "Animated films",
    "The floating isles",
    "#1E1633",
    "#F6C66B",
    "lanterns",
    ["Frame-perfect. Even the clouds applauded.", "A daring rewrite of the script."],
  ),
  science: world("science", "Science", "The orbital sea", "#050D24", "#4DF3E0", "atoms", [
    "Peer review came back glowing.",
    "An excellent theory. Briefly.",
  ]),
  animals: world("animals", "Animals", "The luminous wilds", "#071A14", "#FFC857", "fireflies", [
    "The herd has voted. You lead.",
    "The owls have asked for a second opinion.",
  ]),
  bollywood: world("bollywood", "Bollywood", "Monsoon matinee", "#2A0A1F", "#FF9F1C", "petals", [
    "Right on cue.",
    "One more take.",
  ]),
  hollywood: world("hollywood", "Hollywood", "Studio spotlight", "#0B1020", "#D9C58B", "dust", [
    "Print it.",
    "That’s staying in the outtakes.",
  ]),
  general_current_affairs: world(
    "current-affairs",
    "Current affairs",
    "The newsroom",
    "#081C2B",
    "#5FD0FF",
    "paper",
    ["Front page material.", "Stop the presses."],
  ),
  sitcoms: world("sitcoms", "Sitcoms", "Studio floor", "#2B1640", "#FF8FA3", "bubbles", [
    "Cue applause.",
    "Cue awkward silence.",
  ]),
  slangs: world("slang-and-pop", "Slang & pop", "Neon dance floor", "#12081F", "#C6FF4A", "pixels", [
    "Instant classic.",
    "That aged quickly.",
  ]),
  geography: world("geography", "Geography", "Blue Marble", "#06231F", "#5EE0B5", "mist", [
    "Right on the map.",
    "Scenic detour.",
  ]),
  maths: world("mathematics", "Mathematics", "Crystal canyon", "#0D0B2E", "#A79BFF", "symbols", [
    "It adds up.",
    "A rounding error, surely.",
  ]),
} satisfies Record<QuizGenre, ReturnType<typeof world>>;

export const reviewWorlds = Object.keys(themes) as QuizGenre[];
export const captions: Record<QuizGenre, [string, string, string]> = {
  animation: ["Pick a world.", "Prove your wit.", "Release a lantern"],
  animals: ["Trust your", "wild instincts.", "Call the herd"],
  science: ["Chase a star.", "Test a theory.", "Name a planet"],
  bollywood: ["Find the beat.", "Steal the show.", "Open the film reel"],
  hollywood: ["Take the lead.", "Own the night.", "Cue the lights"],
  general_current_affairs: ["Read the news.", "Make history.", "Open dispatch"],
  sitcoms: ["Cue the fun.", "Time the joke.", "Trip a cloud"],
  slangs: ["Catch the vibe.", "Drop a beat.", "Drop a beat"],
  geography: ["Roam far.", "Think fast.", "Drop a pin"],
  maths: ["Spot the spiral.", "Crack the code.", "Split crystal"],
};
export const bySlug = (slug: string) =>
  QuizGenre.options.find((id) => themes[id].slug === slug) ?? "animation";

const css = document.createElement("style");
css.textContent = Object.values(themes)
  .map(
    ({ slug, colors }) =>
      ':root[data-theme="' +
      slug +
      '"]{' +
      Object.entries(colors)
        .map(([key, value]) => "--" + key + ":" + value)
        .join(";") +
      "}",
  )
  .join("\n");
document.head.append(css);

import { program } from "./program";
export const guides = {
  ...program,
  animals: {
    title: "Golden hour safari",
    invite: "Explore the safari",
    help: "Drag to look around · Tap an animal",
    items: [
      ["Elephant", "An elephant uses its trunk to smell, breathe and grip objects."],
      ["Giraffe", "A giraffe has seven neck vertebrae, just like a human."],
      ["Zebra", "Each zebra has its own pattern of stripes."],
      ["Lion", "Lions live in social groups called prides."],
      ["Monkey", "Some monkeys use their tails to grip branches."],
      ["Bird", "Flying in formation can help birds save energy."],
      ["Fish", "Fish use their gills to take oxygen from water."],
      ["Deer", "Most male deer shed and regrow their antlers each year."],
    ],
  },
  science: {
    title: "The solar system",
    invite: "Explore the planets",
    help: "Drag to tilt · Sizes, distances and speeds are not to scale",
    items: [
      ["Mercury", "The closest planet to the Sun completes an orbit in about 88 Earth days."],
      ["Venus", "Venus takes longer to rotate once than to orbit the Sun."],
      ["Earth", "Liquid oceans cover about 71% of Earth’s surface."],
      ["Mars", "Iron oxides give the surface of Mars its red colour."],
      ["Jupiter", "The Great Red Spot is a giant storm."],
      ["Saturn", "Saturn’s rings consist mostly of particles of ice."],
      ["Uranus", "Uranus rotates almost on its side."],
      ["Neptune", "Neptune takes about 165 Earth years to orbit the Sun."],
    ],
  },
  // User-supplied text only. Clear attribution, wording and rights before launch.
  bollywood: {
    title: "Monsoon matinee",
    invite: "Open the film reel",
    help: "Drag the film strip · Tap the clapperboard for another line",
    items: [
      ["Mr. India", "Mogambo khush hua"],
      ["Sholay", "Kitne aadmi the?"],
      ["3 Idiots", "All is well"],
      ["Om Shanti Om", "Picture abhi baaki hai, mere dost"],
    ],
  },
} as const;
export type Featured = keyof typeof guides;
export type View = {
  weather: string;
  pan: number;
  zoom: number;
  speed: number;
  lit: boolean;
  selected: number;
};
export const initial: View = { weather: "Clear", pan: 0, zoom: 1, speed: 1, lit: true, selected: -1 };
export type Target = { x: number; y: number; r: number; id: number };
export const planetColours = [
  "#d2beb1",
  "#ffbd63",
  "#37b6ff",
  "#ff7043",
  "#eba071",
  "#f5cc7a",
  "#7eeef4",
  "#517bff",
];
// Optional cleared assets. Never resolve a branded image without its licence record.
export const licensedFrames: Partial<Record<Featured, { src: string; credit: string; licence: string }>> = {};

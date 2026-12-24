export const studios = [
  "Disney",
  "Marvel Studios",
  "20th Century Fox",
  "Paramount Pictures",
  "Warner Bros.",
  "Pixar",
  "DreamWorks Animation",
  "MGM",
] as const;

export const program = {
  animation: {
    title: "Lantern flight",
    invite: "Fly with the whale",
    help: "Guide the whale with the pointer or use the flight controls.",
    items: [
      ["Release a lantern", "Watch your lantern drift up through the islands."],
      ["Glide", "Follow the golden lights."],
      ["Dive", "Dip beneath the clouds."],
    ],
  },
  hollywood: {
    title: "Studio spotlight",
    invite: "Explore studios",
    help: "Move the spotlights or tap a studio pair to highlight its names.",
    items: [
      ["Disney & Marvel", "May the Force be with you", "Star Wars"],
      ["Fox & Paramount", "I’ll be back", "The Terminator"],
      ["Warner Bros. & Pixar", "Here’s looking at you, kid", "Casablanca"],
      ["DreamWorks & MGM", "To infinity and beyond!", "Toy Story"],
    ],
  },
  general_current_affairs: {
    title: "From the archive",
    invite: "Open the archive",
    help: "Drag a cutting, tap to unfold or flip to the next page.",
    items: [
      [
        "23 Aug 2023",
        "India’s Chandrayaan-3 lands near the Moon’s south pole",
        "ISRO",
        "https://www.isro.gov.in/media_isro/pdf/APXS_CH3.pdf",
      ],
      [
        "July 2022",
        "Webb telescope’s first full-colour images released",
        "NASA",
        "https://science.nasa.gov/mission/webb/webb-mission-timeline/",
      ],
      [
        "10 Apr 2026",
        "Artemis II crew returns after flying around the Moon",
        "NASA",
        "https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/",
      ],
    ],
  },
  sitcoms: {
    title: "On the studio floor",
    invite: "Visit the set",
    help: "Tap a prop for a line from the show.",
    items: [
      ["Sofa", "How you doin’?", "Friends"],
      ["Coffee", "We were on a break!", "Friends"],
      ["Whiteboard", "Bazinga!", "The Big Bang Theory"],
      ["Fridge", "WTF: why the face", "Modern Family"],
      ["Stapler", "That’s what she said", "The Office"],
    ],
  },
  slangs: {
    title: "Mix the floor",
    invite: "Mix a beat",
    help: "Play the tiles and switch between hip hop, pop and bhangra.",
    items: [
      ["rizz", "Charm, especially when flirting."],
      ["no cap", "Seriously, without exaggeration."],
      ["slay", "Do something exceptionally well."],
      ["delulu", "Playfully unrealistic."],
      ["lowkey", "Quietly or a little bit."],
      ["it’s giving", "It reminds me of…"],
    ],
  },
  geography: {
    title: "Blue Marble",
    invite: "Spin the globe",
    help: "Drag to rotate · Weather and surface details are illustrative.",
    items: [
      ["Farms", "The Nile Delta fans out into the Mediterranean Sea."],
      ["Cities", "Tokyo lies on the island of Honshu."],
      ["Weather", "The equator divides Earth into the northern and southern hemispheres."],
    ],
  },
  maths: {
    title: "Crystal equations",
    invite: "Shape a graph",
    help: "Adjust the sine wave and pick a formula to unpack it.",
    items: [
      ["Euler", "Euler’s identity connects five fundamental constants.", "e^{i\\pi}+1=0"],
      ["Pythagoras", "For a right triangle, c is the hypotenuse.", "a^2+b^2=c^2"],
      [
        "Quadratic",
        "The roots of a quadratic with nonzero leading coefficient a.",
        "x=\\frac{-b\\pm\\sqrt{b^2-4ac}}{2a}",
      ],
      ["Circle", "Multiply the square of the radius by pi for the area.", "A=\\pi r^2"],
      [
        "Integral",
        "Integrating a continuous derivative gives the net change.",
        "\\int_a^b f'(x)\\,dx=f(b)-f(a)",
      ],
    ],
  },
} as const;
export const mathCredits = [
  ["Mathematics is the queen of the sciences", "attributed to Gauss"],
  ["The essence of mathematics lies in its freedom", "Cantor"],
  ["We must know. We will know.", "Hilbert"],
];
export const nasa =
  "https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/";

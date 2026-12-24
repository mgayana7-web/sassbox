import { encore } from "./encore.js";
import type { QuizGenre } from "@sassbox/shared";
import { bankSchema, type Bank } from "./gemini.js";

// Prompt, correct option, three distractors. Positions are mixed again at duel start.
const scripts: Record<QuizGenre, [string, string, string, string, string][]> = {
  animation: [
    ["Which rendering architecture, named for the idea of drawing everything visible, powered the original RenderMan implementation for Toy Story?", "REYES", "Metropolis light transport", "Bidirectional path tracing", "Photon mapping"],
    ["Which ocean current carries the turtles past the reef toward Sydney in Finding Nemo?", "East Australian", "Agulhas", "Kuroshio", "Humboldt"],
    ["In Spirited Away, which name is given to the heroine after part of her signature is taken?", "Sen", "Lin", "Rin", "Mei"],
    ["What does the critic request before being served the title dish in Ratatouille?", "Perspective", "Bouillabaisse", "Confit", "Cassoulet"],
    ["Which live-action musical supplies the dance clips collected by the robot in WALL-E?", "Hello, Dolly!", "Singin’ in the Rain", "Oklahoma!", "Carousel"],
  ],
  bollywood: [
    ["Who was the cinematographer on Guru Dutt’s widescreen film Kaagaz Ke Phool?", "V. K. Murthy", "Subrata Mitra", "Santosh Sivan", "Ravi K. Chandran"],
    ["Which lyricist wrote the songs of Lagaan to music by A. R. Rahman?", "Javed Akhtar", "Gulzar", "Prasoon Joshi", "Sameer"],
    ["Which Hindi adaptation relocates Shakespeare’s Macbeth to the Mumbai underworld?", "Maqbool", "Omkara", "Haider", "Angoor"],
    ["Who composed the score for the 1975 Hindi film Sholay?", "R. D. Burman", "S. D. Burman", "Naushad", "Madan Mohan"],
    ["Which novel by R. K. Narayan became a 1965 Hindi film with Dev Anand as a tourist escort?", "The Guide", "The Bachelor of Arts", "The English Teacher", "The Dark Room"],
  ],
  hollywood: [
    ["Which editor collaborated with Scorsese on Raging Bull and Goodfellas?", "Thelma Schoonmaker", "Dede Allen", "Anne Coates", "Verna Fields"],
    ["Which lens effect keeps a subject the same size while the background stretches in Vertigo?", "Dolly zoom", "Rack focus", "Whip pan", "Split diopter"],
    ["Which composer scored both Chinatown and the original Alien?", "Jerry Goldsmith", "John Williams", "James Horner", "Bernard Herrmann"],
    ["Which film won Best Picture at the ceremony where Saving Private Ryan won Best Director?", "Shakespeare in Love", "Life Is Beautiful", "The Thin Red Line", "Elizabeth"],
    ["Which cinematographer shot the deep-focus compositions of Citizen Kane?", "Gregg Toland", "James Wong Howe", "Gordon Willis", "Conrad Hall"],
  ],
  general_current_affairs: [
    ["Which country became NATO’s 32nd member in March 2024?", "Sweden", "Finland", "Montenegro", "North Macedonia"],
    ["Which body became a permanent G20 member at the 2023 New Delhi summit?", "African Union", "ASEAN", "Arab League", "Mercosur"],
    ["Which Indian mission entered a halo orbit around the Sun–Earth first Lagrange point in January 2024?", "Aditya-L1", "Chandrayaan-3", "AstroSat", "XPoSat"],
    ["Which city hosted the UN climate summit that set a new climate finance goal of at least $300 billion annually by 2035?", "Baku", "Dubai", "Belém", "Sharm el-Sheikh"],
    ["Which Indian submarine class includes the nuclear-powered ballistic missile boat commissioned as Arighaat in 2024?", "Arihant", "Kalvari", "Shishumar", "Sindhughosh"],
  ],
  sitcoms: [
    ["Which fictional Indiana town rivals Pawnee before their merger in Parks and Recreation?", "Eagleton", "Shelbyville", "Glenview", "Fairfield"],
    ["In Frasier, what are the call letters of the Seattle station that airs the psychiatrist’s show?", "KACL", "WKRP", "KBBL", "WNYX"],
    ["Which fictional film in Seinfeld is described as an erotic journey from Milan to Minsk?", "Rochelle, Rochelle", "Prognosis Negative", "Sack Lunch", "Chunnel"],
    ["Which Community instructor teaches Spanish before returning as a student and later becoming a security guard?", "Ben Chang", "Ian Duncan", "Buzz Hickey", "Marshall Kane"],
    ["Which fictional board game does Ben Wyatt invent between jobs in Parks and Recreation?", "The Cones of Dunshire", "Dunshire & Co.", "Grant & Sons", "Sweetums"],
  ],
  slangs: [
    ["Which term describes a fan’s one-sided emotional bond with a creator who has never met them?", "Parasocial", "Reciprocal", "Symbiotic", "Intertextual"],
    ["Which meme names an overnight internet darling whose offensive past soon comes to light?", "Milkshake duck", "Context collapse", "Subtweet", "Doomscroll"],
    ["Which slang term for an obsessive fan originated as the title of a 2000 Eminem track?", "Stan", "Simp", "Bias", "Main"],
    ["What is the practice of quietly hinting at a new partner by showing only their hand on social media?", "Soft launch", "Love bombing", "Ghosting", "Orbiting"],
    ["Which term describes a company staying quiet about real sustainability gains to avoid scrutiny of its climate claims?", "Greenhushing", "Greenwashing", "Astroturfing", "Brandjacking"],
  ],
  geography: [
    ["A ship crosses from the Black Sea toward the Aegean. Which strait follows the Sea of Marmara?", "Dardanelles", "Bosporus", "Kerch", "Otranto"],
    ["At noon solar time on longitude 45° east, what is local solar time at 30° west?", "07:00", "09:00", "15:00", "17:00"],
    ["Which river passes through Vienna, Bratislava and Budapest before reaching a delta on the Black Sea?", "Danube", "Rhine", "Elbe", "Vistula"],
    ["Which landlocked nation lies entirely above 1,000 metres and is surrounded by one other country?", "Lesotho", "Eswatini", "Bhutan", "Andorra"],
    ["Which African lake drains via the Shire River into the Zambezi?", "Lake Malawi", "Lake Victoria", "Lake Tanganyika", "Lake Turkana"],
  ],
  maths: [
    ["Two fair dice are rolled. Given an even total, what is the probability of a double?", "1/3", "1/6", "1/4", "1/2"],
    ["A price rises by 25% then falls by 28%. What is the net change?", "10% decrease", "3% decrease", "7% increase", "12% decrease"],
    ["If x plus its reciprocal equals five, what is the sum of their squares?", "23", "25", "27", "21"],
    ["How many distinct arrangements of the letters in BANANA are possible?", "60", "120", "90", "180"],
    ["A train covers equal distances at 40 and 60 km/h. What is the average speed?", "48 km/h", "50 km/h", "52 km/h", "45 km/h"],
  ],
  science: [
    ["A radioactive sample retains one eighth of its initial activity after 36 hours. Find its half-life.", "12 hours", "9 hours", "6 hours", "18 hours"],
    ["A sealed gas expands to three times its volume while its absolute temperature doubles. What fraction of its initial pressure remains?", "Two thirds", "One third", "One sixth", "Three halves"],
    ["If a satellite’s circular orbit radius quadruples, by what factor does its orbital period increase?", "Eight", "Four", "Sixteen", "Two"],
    ["Which enzyme joins adjacent Okazaki fragments during DNA replication?", "Ligase", "Helicase", "Primase", "Topoisomerase"],
    ["A resistor’s voltage triples while resistance stays fixed. By what factor does power increase?", "Nine", "Three", "Six", "Twenty-seven"],
  ],
  animals: [
    ["Which marine mammal uses signature whistles that function as individual identity signals?", "Bottlenose dolphin", "Harbor seal", "Sea otter", "Dugong"],
    ["Which group of mammals uses electroreception in a bill and lays eggs?", "Monotremes", "Marsupials", "Pangolins", "Xenarthrans"],
    ["Which pigment transports oxygen using copper in the blood of octopuses?", "Hemocyanin", "Hemoglobin", "Myoglobin", "Chlorocruorin"],
    ["Which bird raises a chick through two summers on subantarctic islands and has an unusually long breeding cycle?", "King penguin", "Emperor penguin", "Adélie penguin", "Gentoo penguin"],
    ["Which sensory structure detects water displacement along the flanks of most fish?", "Lateral line", "Swim bladder", "Gill arch", "Operculum"],
  ],
};

export function fallback(genre: QuizGenre, alternate = false): Bank {
  return bankSchema.parse({
    questions: (alternate ? encore : scripts)[genre].map(([prompt, ...options], i) => {
      const correctIndex = (i * 3 + 1) % 4;
      options.splice(correctIndex, 0, options.shift()!);
      return { prompt, options, correctIndex, difficulty: "hard",
        ...(!alternate && genre === "animation" ? { movieId: [862, 12, 129, 2062, 10681][i] } : {}) };
    }),
    banter: ["That plot twist deserves popcorn.", "Your comeback just got a sequel!", "Cue the dramatic zoom."],
  });
}

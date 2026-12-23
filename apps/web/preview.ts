import type { Fixture, Friend, Match } from "./client";

export function fixture(page: string): Fixture {
  const session = { user: { username: "marlo", id: "me", email: "preview@example.org" }, accessToken: "" };
  const friends: Friend[] = ["sundrop", "lumiere", "theodore", "november"].map((username, i) => ({
    userId: String(i),
    username,
    online: i < 3,
    inDuel: i === 2,
  }));
  const matches: Match[] = friends.map((f, i) => ({
    duelId: String(i),
    opponent: f.username,
    score: [618, 412, 563, 505][i],
    against: [496, 573, 411, 387][i],
    rating: [1284, 1270, 1285, 1269][i],
    delta: [14, -15, 16, 13][i],
    reason: "complete",
    outcome: i === 1 ? "Loss" : "Win",
    finishedAt: new Date(Date.now() - (i + 1) * 36000000).toISOString(),
  }));
  const messages = [
    "Ready for another round?",
    "Only if you promise no spoilers.",
    "Deal. I’ve got the popcorn.",
  ].map((text, i) => ({
    text,
    id: String(i),
    senderId: i === 1 ? "me" : "0",
    recipientId: i === 1 ? "0" : "me",
    createdAt: new Date(Date.now() - (3 - i) * 60000).toISOString(),
  }));
  const duel = { duelId: "preview", players: ["me", "0"] };
  return {
    session,
    friends,
    messages,
    history: { matches, rating: 1284 },
    dm: page === "dm" ? "0" : undefined,
    game:
      page === "duel"
        ? {
            ...duel,
            round: 3,
            deadline: Date.now() + 15000,
            serverTime: Date.now(),
            submitted: false,
            scores: [268, 136],
            phase: "playing",
            question: {
              prompt: "In Spirited Away, where does Chihiro work to rescue her parents?",
              options: ["A tea house", "A flower shop", "A bathhouse", "A train station"],
              difficulty: "medium",
            },
          }
        : undefined,
    result:
      page === "summary"
        ? {
            ...duel,
            scores: [618, 496],
            winner: "me",
            ratings: [1284, 1215],
            reason: "complete",
          }
        : undefined,
  };
}

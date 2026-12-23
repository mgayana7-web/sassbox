import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";

const rawMovie = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1).max(160),
  release_date: z.iso.date().or(z.literal("")).nullish(),
  genre_ids: z.array(z.number().int().positive()).refine(ids => ids.includes(16)),
  poster_path: z.string().regex(/^\/[\w.-]+$/).nullish(),
}).transform(row => ({
  id: row.id,
  title: row.title.replace(/\s+/g, " "),
  year: row.release_date ? Number(row.release_date.slice(0, 4)) : null,
  genres: [...new Set(row.genre_ids)].sort((a, b) => a - b),
  posterPath: row.poster_path ?? null,
}));
export type Movie = z.output<typeof rawMovie>;

export function credential(value?: string) {
  const trimmed = value?.trim();
  return trimmed && !trimmed.startsWith("your-") ? trimmed : undefined;
}

export function tmdb(env = process.env, http = fetch) {
  const bearer = credential(env.TMDB_READ_ACCESS_TOKEN);
  const key = credential(env.TMDB_API_KEY);
  let cache: Movie[] = [];
  let expires = 0;
  let retryAt = 0;
  let pending: Promise<Movie[]> | undefined;

  async function load() {
    if ((!bearer && !key) || Date.now() < retryAt) throw new Error("TMDB unavailable");
    let token = bearer;
    for (let attempt = 0; attempt < 3; attempt++) {
      const url = new URL("https://api.themoviedb.org/3/discover/movie");
      url.searchParams.set("with_genres", "16");
      url.searchParams.set("include_adult", "false");
      if (!token && key) url.searchParams.set("api_key", key);
      const response = await http(url, {
        headers: token ? { Authorization: "Bearer " + token } : {},
        signal: AbortSignal.timeout(2500),
      }).catch(() => null);
      if (response?.ok) {
        const { results } = z.object({ results: z.array(z.unknown()) }).parse(await response.json());
        const movies = new Map<number, Movie>();
        for (const item of results) {
          const parsed = rawMovie.safeParse(item);
          if (parsed.success) movies.set(parsed.data.id, parsed.data);
        }
        if (!movies.size) throw new Error("No animated movies");
        cache = [...movies.values()];
        expires = Date.now() + 6 * 3600_000;
        return cache;
      }
      await response?.body?.cancel();
      if (token && key && (response?.status === 401 || response?.status === 403)) {
        token = undefined;
        continue;
      }
      if (response && response.status !== 429 && response.status < 500) break;
      const after = response?.headers.get("Retry-After");
      const wait = after && /^\d+$/.test(after) ? Number(after) * 1000
        : (after && Date.parse(after) - Date.now()) || 200 * 2 ** attempt;
      retryAt = Date.now() + Math.max(0, wait);
      if (wait > 1000 || attempt === 2) break;
      await delay(Math.max(0, wait));
    }
    throw new Error("TMDB unavailable");
  }

  return () => {
    if (Date.now() < expires) return Promise.resolve(cache);
    return pending ??= load().finally(() => { pending = undefined; });
  };
}

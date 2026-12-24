import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Tour, useDirector } from "./themes/tour";
import { refresh, type Fixture, type Session } from "./client";
import { Brand } from "./ui";
import { Landing } from "./Landing";
import { lobby, navigate, remember, useRoute } from "./routes";
import { themes } from "./themes";
import { World } from "./themes/World";
import "./style.css";
import "./motion.css";
import "./storybook.css";
import "./themes/world.css";
import "./themes/tour.css";

const House = lazy(() => import("./House").then(m => ({ default: m.House })));

function App({ demo, guest }: { demo?: Fixture; guest: boolean }) {
  const [session, change] = useState<Session | null | undefined>(guest ? null : demo?.session);

  const route = useRoute();
  const { genre, area } = route;
  const tour = useDirector(genre, session === null && area === "signup");
  useLayoutEffect(() => {
    if (area === "g" || area === "signup") remember(genre);
    if (location.pathname !== route.path) return;
    if (area === "g" && route.path.split("/")[2] !== themes[genre].slug) {
      navigate(lobby(genre) + route.path.split("/").slice(3).map(s => "/" + s).join(""), true);
    } else if (session && !["g", "friends", "history"].includes(area)) {
      navigate(lobby(genre), true);
    } else if (!session && area === "signup" && route.path !== "/signup" && route.path !== "/signup/" + themes[genre].slug) {
      navigate("/signup/" + themes[genre].slug, true);
    }
  }, [route.path, session, genre, area]);
  useEffect(() => {
    if (demo) return;
    const listener = (e: Event) => change((e as CustomEvent<Session | null>).detail);
    window.addEventListener("session", listener);
    if (!guest) refresh().catch(() => change(null));
    return () => window.removeEventListener("session", listener);
  }, [demo, guest]);
  const loading = <div className="loading" role="status"><Brand />{themes[genre].loading}</div>;
  return (
    <Tour.Provider value={tour}>
      <World genre={genre} />
      {session === undefined ? loading : session ? (
        <Suspense fallback={loading}><House key={session.user.id} session={session} demo={demo} /></Suspense>
      ) : (
        <Landing />
      )}
      {import.meta.env.DEV && (
        <aside className="preview">
          {demo ? (
            <>
              {["signup", "signin", "lobby", "cooldown", "queue", "dm", "duel", "summary"].map((name) => (
                <a key={name} href={"?preview=" + name}>
                  {name}
                </a>
              ))}
              <a href="/">Exit preview</a>
            </>
          ) : (
            <a href="?preview=lobby">Dev preview ↗</a>
          )}
        </aside>
      )}
    </Tour.Provider>
  );
}

async function boot() {
  const page = new URLSearchParams(location.search).get("preview");
  const guest = import.meta.env.DEV && (page === "signin" || page === "signup");
  if (guest && location.pathname === "/") navigate("/" + page, true);
  const demo = import.meta.env.DEV && page && !guest ? (await import("./preview")).fixture(page) : undefined;
  createRoot(document.getElementById("root")!).render(<App demo={demo} guest={guest} />);
}
void boot();

import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, Eye, EyeOff, Film, LockKeyhole, Mail, UserRound } from "lucide-react";
import { loginSchema, registerSchema } from "@sassbox/shared";
import { refresh, signIn, type Fixture, type Session } from "./client";
import { House } from "./House";
import { Brand } from "./ui";
import { Backdrop } from "./Motion";
import "./style.css";
import "./motion.css";

function Auth() {
  const [register, mode] = useState(false);
  const [visible, show] = useState(false);
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = (register ? registerSchema : loginSchema).safeParse(data);
    if (!parsed.success) return warn("Check your email, password and username.");
    wait(true);
    try {
      await signIn(register ? "register" : "login", parsed.data);
    } catch (err) {
      warn((err as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="entry">
      <Backdrop scenic />
      <Brand />
      <section className="pitch">
        <div className="eyebrow">
          <Film size={17} /> Animated movie trivia
        </div>
        <h1>
          Movie magic.
          <br />
          <em>Friendly rivalry.</em>
        </h1>
        <p>
          Challenge a friend to five rounds of animated film trivia.
          <br className="wide" /> Quick answers, sharp wit, and a little sass.
        </p>
      </section>
      <div className="admission">
        <form className="ticket" onSubmit={submit}>
          <div className="ornament" aria-hidden="true">
            ✦ &nbsp; Admit one &nbsp; ✦
          </div>
          <h2>{register ? "Join the show" : "Welcome back"}</h2>
          <p>{register ? "Create your SassBox account." : "Sign in to enter the lobby."}</p>
          {register && (
            <label>
              Username
              <div className="field">
                <UserRound />
                <input
                  name="username"
                  required
                  autoComplete="username"
                  placeholder="Your screen name"
                  pattern="[a-zA-Z0-9_]{3,30}"
                  title="3–30 letters, numbers or underscores"
                />
              </div>
            </label>
          )}
          <label>
            Email address
            <div className="field">
              <Mail />
              <input type="email" name="email" placeholder="you@example.com" autoComplete="email" required />
            </div>
          </label>
          <label>
            Password
            <div className="field">
              <LockKeyhole />
              <input
                type={visible ? "text" : "password"}
                name="password"
                required
                minLength={12}
                maxLength={128}
                placeholder={register ? "12+ characters" : "Enter your password"}
                autoComplete={register ? "new-password" : "current-password"}
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => show(!visible)}
              >
                {visible ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "One moment…" : register ? "Create account" : "Sign in"}
            <ArrowRight size={19} />
          </button>
          <div className="stub">
            <div>
              {register ? "Already a member?" : "New to SassBox?"}{" "}
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  mode(!register);
                  warn("");
                  show(false);
                }}
              >
                {register ? "Sign in" : "Create account"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}

function App({ demo }: { demo?: Fixture }) {
  const [session, change] = useState<Session | null | undefined>(demo?.session);
  useEffect(() => {
    if (demo) return;
    const listener = (e: Event) => change((e as CustomEvent<Session | null>).detail);
    window.addEventListener("session", listener);
    refresh().catch(() => change(null));
    return () => window.removeEventListener("session", listener);
  }, [demo]);
  return (
    <>
      {session === undefined ? (
        <div className="loading">
          <Brand />
        </div>
      ) : session ? (
        <House key={session.user.id} session={session} demo={demo} />
      ) : (
        <Auth />
      )}
      {import.meta.env.DEV && (
        <aside className="preview">
          {demo ? (
            <>
              {["lobby", "dm", "duel", "summary"].map((name) => (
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
    </>
  );
}

async function boot() {
  const page = new URLSearchParams(location.search).get("preview");
  const demo = import.meta.env.DEV && page ? (await import("./preview")).fixture(page) : undefined;
  createRoot(document.getElementById("root")!).render(<App demo={demo} />);
}
void boot();

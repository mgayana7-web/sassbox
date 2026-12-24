import { Carousel } from "./Carousel";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Eye, EyeOff, KeyRound, Mail, Play, UserRound, X } from "lucide-react";
import { loginSchema, registerSchema, type QuizGenre } from "@sassbox/shared";
import { signIn } from "./client";
import { useTour } from "./themes/tour";
import { navigate, useRoute } from "./routes";
import { captions, themes, reviewWorlds } from "./themes";
import { Brand } from "./ui";
import { Clock, useSeconds } from "./Motion";
import { Actors } from "./themes/Actors";
import { Explore } from "./themes/Explore";
import { Reel } from "./Reel";

// Standalone practice content. Never derived from a live deck or a cached question.
const practice = {
  prompt: "A 24 fps editor cuts 25% from a four-second shot, then removes 12 more frames. How many remain?",
  options: ["48", "54", "60", "72"], solution: 2,
};
function Teaser({ genre, close }: { genre: QuizGenre; close: () => void }) {
  const tour=useTour()
  const dialog = useRef<HTMLDialogElement>(null);
  const [deadline] = useState(() => Date.now() + 15000);
  const seconds = useSeconds(deadline);
  const [pick, answer] = useState<number>();
  const done = !seconds || pick !== undefined;
  const correct = pick === practice.solution;
  function submit(i: number) {
    if (!done && Date.now() < deadline) {answer(i);tour.chime(i===practice.solution?"correct":"wrong")}
  }
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return <dialog className="sample" ref={dialog} aria-labelledby="practice" onClose={close}
    onKeyDown={e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const index = "abcd1234".indexOf(e.key.toLowerCase());
      if (index >= 0 && e.key.length === 1) submit(index % 4);
    }}>
    <div className="row">
      <span className="eyebrow grow">Practice only</span>
      <button aria-label="Close practice" onClick={() => dialog.current?.close()}><X /></button>
    </div>
    {!done && <Clock deadline={deadline} seconds={seconds} paused={false} />}
    <h2 id="practice">{practice.prompt}</h2>
    <div className="answers">
      {practice.options.map((value, i) => <button key={value} disabled={done} onClick={() => submit(i)}>
        {"ABCD"[i]} · {value}
        {done && (i === practice.solution ? <Check className="positive" /> : i === pick ? <X className="negative" /> : null)}
      </button>)}
    </div>
    <div role="status">{done ? <>
      <b className={correct ? "positive" : "negative"}>{correct ? "Correct!" : pick === undefined ? "Time’s up." : "Incorrect."} 24 × 3 − 12 = 60 frames.</b>
      <p>Projectionist · {themes[genre].projectionist[correct ? 0 : 1]}</p>
    </> : "Choose A–D or press 1–4. No play token needed."}</div>
  </dialog>;
}

function Account({ register }: { register: boolean }) {
  const { edit } = useTour();
  function checkDraft(form: HTMLFormElement) {
    edit(form.matches(":focus-within") || Array.from(form.querySelectorAll("input")).some(field => !!field.value));
  }
  const [visible, show] = useState(false);
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const [verify, setVerify] = useState(false);
  const [length, measure] = useState(0);
  const [errors, validate] = useState<Record<string, string>>({});
  const fields = [
    { name: "username", label: "Username", type: "text", icon: UserRound, hint: "3–30 letters, digits or underscores", auto: "username" },
    { name: "email", label: "Email address", type: "email", icon: Mail, hint: "Enter a valid email address", auto: "email" },
    { name: "password", label: "Password", type: visible ? "text" : "password", icon: KeyRound, hint: "Use 12–128 characters", auto: register ? "new-password" : "current-password" },
  ].slice(register ? 0 : 1);
  async function submit(event: FormEvent<HTMLFormElement>, resend = false) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = (register ? registerSchema : loginSchema).safeParse(data);
    if (!parsed.success) {
      const invalid = fields.filter(f => parsed.error.issues.some(issue => issue.path[0] === f.name));
      validate(Object.fromEntries(invalid.map(f => [f.name, f.hint])));
      event.currentTarget.querySelector<HTMLInputElement>('[name="' + invalid[0]?.name + '"]')?.focus();
      return;
    }
    wait(true);
    warn("");
    try {
      const result = await signIn(register ? "register" : "login", verify && !resend
        ? { ...parsed.data, code: String(data.code ?? "").trim() } : parsed.data);
      if (register && !result) {
        setVerify(true);
        requestAnimationFrame(() => {
          const field = document.querySelector<HTMLInputElement>("#code");
          if (field) { field.value = ""; field.focus(); }
        });
      }
    } catch (err) {
      warn((err as Error).message);
    } finally { wait(false); }
  }
  const route = useRoute();
  const target = register ? "/signin" : "/signup/" + themes[route.genre].slug;
  return <form className="account" onFocus={() => edit(true)} onInput={e => checkDraft(e.currentTarget)}
    onBlur={e => { const form = e.currentTarget; queueMicrotask(() => checkDraft(form)); }} noValidate onSubmit={e=>submit(e,(e.nativeEvent as SubmitEvent).submitter?.id==="resend")} aria-busy={busy}>
    <h2>{register ? "Create your account" : "Welcome back"}</h2>
    <p>{register ? "Already a player?" : "New to SassBox?"} <a href={target} onClick={e => {
      e.preventDefault();
      navigate(target);
    }}>{register ? "Sign in" : "Sign up"}</a></p>
    {fields.map(({ name, label, type, icon: Icon, auto }) => <div className="datum" key={name}>
      <label htmlFor={name}>{label}</label>
      <div className="line-input">
        <Icon aria-hidden="true" />
        <input id={name} type={type} name={name} required autoComplete={auto}
          placeholder={name === "email" ? "you@example.com" : name === "username" ? "Your screen name" : register ? "At least 12 characters" : "Enter your password"}
          readOnly={busy || verify} aria-invalid={!!errors[name]} aria-describedby={name + "-hint"}
          onChange={e => {
            if (name === "password") measure(e.target.value.length);
            if (errors[name]) validate({ ...errors, [name]: "" });
          }} />
        {name === "password" && <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => show(!visible)}>
          {visible ? <EyeOff /> : <Eye />}
        </button>}
      </div>
      <small id={name + "-hint"} className={errors[name] ? "negative" : ""} aria-live="polite">
        {errors[name] || (name === "password" && register &&
          (length && length < 12 ? (12 - length) + " more characters needed" : "For strength, use several unrelated words."))}
      </small>
    </div>)}
    {verify && <div className="datum">
      <label htmlFor="code">Email verification code</label>
      <div className="line-input"><Mail aria-hidden="true"/>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6 digits" required />
      </div>
      <small role="status">Check your inbox. Your code expires in 10 minutes.</small>
      <button type="button" className="link" disabled={busy} onClick={()=>{setVerify(false);warn("")}}>Edit details</button>
    </div>}
    {error && <p className="negative" role="alert">{error}</p>}
    <button className="primary" disabled={busy}>
      {busy ? "One moment…" : verify ? "Verify and create account" : register ? "Create account" : "Sign in"} <ArrowRight />
    </button>
    {verify && <button id="resend" type="submit" className="link" disabled={busy}>Resend after 60 seconds</button>}
  </form>;
}

export function Landing() {
  const tour = useTour();
  const { area, genre } = useRoute();
  const register = area === "signup";
  const [playing, play] = useState(false);
  const [line,punch] = captions[genre];
  const cards = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shelf = cards.current;
    const card = shelf?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (shelf && card) shelf.scrollTo({left:card.offsetLeft - (shelf.clientWidth - card.offsetWidth)/2,behavior:tour.posterOnly?"instant":"smooth"});
  },[genre]);
  function teaser(open: boolean) { play(open); tour.practice(open); }
  return <main className="landing" onClick={e => {
    if (register && !tour.paused && !tour.posterOnly && e.target instanceof Element &&
        !e.target.closest("form, button, a, dialog, .atlas, .mast") && !window.getSelection()?.toString()) {
      tour.interact();
    }
  }}>
    <div className="mast"><Brand />{!register && <Reel demo={area !== ""} />}</div>
    <div className="opening-grid">
      <section className="invitation">
        <Actors key={"cast-"+genre} genre={genre} />
        <div className="eyebrow">1v1 trivia duels</div>
        <h1 key={genre}>{line}<br /><em>{punch}</em></h1>
        <p>Five rounds. Fifteen seconds each.<br />Challenge a friend or take on a stranger.</p>
        <div className="invitation-actions">
          <button className="try" onClick={() => teaser(true)}><Play /> Try a question</button>
          <Explore key={genre} genre={genre}/>
        </div>
      </section>
      <Account key={area} register={register} />
    </div>
    {register && <section className="atlas" aria-label="Choose your world">
      <div className="eyebrow">Choose your world
        <span>{tour.posterOnly ? "Still scenes" : tour.held ? "World held" : tour.paused || tour.editing ? "Tour paused" : "5s tour"}</span>
      </div>
      <Carousel><div ref={cards} className="destinations">
        {reviewWorlds.map(id => <button key={id} aria-pressed={id === genre} className={id}
          style={{"--thumb": "url(/worlds/" + (id === "animation" ? id : themes[id].slug) + "-thumb.webp)"} as React.CSSProperties}
          onClick={() => tour.select(id, true)}>
          <span><b>{themes[id].name}</b><small>{themes[id].tagline}</small></span>
          {genre === id && <Check />}
        </button>)}
      </div></Carousel>
    </section>}
    {playing && <Teaser genre={genre} close={() => teaser(false)} />}
  </main>;
}

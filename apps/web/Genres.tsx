import { Carousel } from "./Carousel";
import { QuizGenre } from "@sassbox/shared";
import { Sparkles, Film, Clapperboard, Newspaper, Tv, MessagesSquare, Globe, Sigma, Atom, PawPrint, type LucideIcon } from "lucide-react";
import type { Stage } from "./useStage";
import { useSeconds } from "./Motion";

export const shows: Record<QuizGenre, [string, string, LucideIcon]> = {
  animation: ["Animated films", "Between the frames", Sparkles],
  bollywood: ["Bollywood", "Beyond the songs", Film],
  hollywood: ["Hollywood", "Behind the credits", Clapperboard],
  general_current_affairs: ["Current affairs", "Headlines & defence", Newspaper],
  sitcoms: ["Sitcoms", "Cue the laugh track", Tv],
  slangs: ["Slang & pop", "Very online", MessagesSquare],
  geography: ["Geography", "Take the scenic route", Globe],
  maths: ["Mathematics", "Plot the twist", Sigma],
  science: ["Science", "Test a theory", Atom],
  animals: ["Animals", "Wildlife after dark", PawPrint],
};

export function Genres({ stage }: { stage: Stage }) {
  return (
    <Carousel><section className="shelf" aria-label="Choose a genre">
      {QuizGenre.options.map(genre => {
        const [name, tagline, Icon] = shows[genre];
        return <button key={genre} disabled={!!stage.game}
          aria-pressed={!stage.game?.anyGenre && (stage.game?.genre ?? stage.genre) === genre}
          onClick={() => stage.selectGenre(genre)}>
          <Icon aria-hidden="true" />
          <b>{name}</b><small>{tagline}</small>
        </button>;
      })}
    </section></Carousel>
  );
}

export function Token({ quota }: Pick<Stage, "quota">) {
  const left = useSeconds(quota ?? undefined);
  const clock = [Math.floor(left / 3600), Math.floor(left / 60) % 60, left % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
  return <div className="token" role="timer">
    {quota === 0 ? "1 play ready · 1h recharge · 3h or 6h at peak demand" :
      !quota || !left ? "Checking play availability…" : "Next play in " + clock}
  </div>;
}

import { useEffect, useState, type CSSProperties } from "react";

// The theatre and beams are independent, clipped compositing layers.
export function Backdrop({ scenic = false }: { scenic?: boolean }) {
  return (
    <div className={scenic ? "backdrop scenic" : "backdrop"} aria-hidden="true">
      {scenic && <div className="panorama" />}
      <div className="beam left" />
      <div className="beam right" />
      <div className="dust" />
    </div>
  );
}

// Stable columns of tabular figures. Only the reel transforms move, never the text layout.
export function Count({ value }: { value: number }) {
  return (
    <span className="count">
      <span className="sr">{value}</span>
      <span aria-hidden="true" className="reels">
        {Array.from(String(value))
          .reverse()
          .map((digit, place) =>
            digit === "-" ? (
              <span key={place}>−</span>
            ) : (
              <span className="digit" key={place}>
                <span style={{ "--number": Number(digit) } as CSSProperties}>
                  {"0\n1\n2\n3\n4\n5\n6\n7\n8\n9"}
                </span>
              </span>
            ),
          )}
      </span>
    </span>
  );
}

export function useSeconds(deadline?: number) {
  const [, render] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const end = deadline;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const left = end - Date.now();
      if (left > 0)
        timer = setTimeout(
          () => {
            render((n) => n + 1);
            schedule();
          },
          (left % 1000 || 1000) + 4,
        );
    }
    schedule();
    return () => clearTimeout(timer);
  }, [deadline]);
  return Math.max(0, Math.ceil(((deadline ?? 0) - Date.now()) / 1000));
}

export function Clock({ deadline, paused, seconds }: { deadline: number; paused: boolean; seconds: number }) {
  const duration = paused ? 20 : 15;
  const [start] = useState(() => Date.now());
  const style = {
    "--half": duration / 2 + "s",
    "--offset": Math.min(0, (deadline - start) / 1000 - duration) + "s",
    "--progress": Math.max(0, 1 - seconds / duration),
  } as CSSProperties;
  return (
    <div
      className={"clock" + (paused ? " held" : seconds <= 5 ? " urgent" : "")}
      style={style}
      role="timer"
      aria-label={seconds + " seconds remaining"}
    >
      <span className="arc" aria-hidden="true" />
      <span className="arc" aria-hidden="true" />
      <b>
        {seconds}
        <span>s</span>
      </b>
    </div>
  );
}

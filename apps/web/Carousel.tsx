import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Carousel({ children }: { children: ReactNode }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const row = wrapper.current!.lastElementChild as HTMLElement;
    function measure() {
      const range = row.scrollWidth - row.clientWidth;
      setProgress(range > 1 ? Math.min(100, Math.max(0, Math.round((100 * row.scrollLeft) / range))) : -1);
    }
    const resize = new ResizeObserver(measure);
    resize.observe(row);
    row.addEventListener("scroll", measure);
    measure();
    return () => {
      resize.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, []);
  function slide(direction: number) {
    const row = wrapper.current!.lastElementChild as HTMLElement;
    row.scrollBy({ left: direction * row.clientWidth * 0.78 });
  }
  return (
    <div className="carousel" ref={wrapper}>
      {progress >= 0 && (
        <div className="carousel-controls">
          <div className="carousel-meter" aria-hidden>
            <i style={{ transform: "scaleX(" + (0.12 + 0.0088 * progress) + ")" }} />
          </div>
          <button aria-label="Previous genres" disabled={!progress} onClick={() => slide(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="More genres" disabled={progress === 100} onClick={() => slide(1)}>
            <ChevronRight />
          </button>
        </div>
      )}
      {children}
    </div>
  );
}

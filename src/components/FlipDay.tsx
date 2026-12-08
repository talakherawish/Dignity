import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * The day of an activity as a split-flap display: two tiles, each digit cut
 * across the middle like a departures board, that roll up from 0 to the day
 * the first time the entry scrolls into view.
 *
 * The server renders the finished day, so the page reads right before any
 * script runs and for visitors who asked for reduced motion, who never see
 * the roll. The tiles are decoration; the day is read out once, as text.
 */

/** One flap, mid-roll. The last flap of a digit falls slower, so it settles. */
const FLAP_MS = 70;
const LAST_FLAP_MS = 260;

type Phase = "still" | "armed" | "rolling";

type DigitState = { previous: number; current: number; flips: number };

function FlipDigit({ target, phase }: { target: number; phase: Phase }) {
  const [state, setState] = useState<DigitState>({ previous: target, current: target, flips: 0 });

  // Armed: wound back to 0, out of sight, waiting to be scrolled to.
  useEffect(() => {
    if (phase === "armed") setState({ previous: 0, current: 0, flips: 0 });
  }, [phase]);

  useEffect(() => {
    if (phase !== "rolling" || state.current === target) return;
    const id = window.setTimeout(
      () =>
        setState((s) => ({ previous: s.current, current: (s.current + 1) % 10, flips: s.flips + 1 })),
      FLAP_MS,
    );
    return () => window.clearTimeout(id);
  }, [phase, state, target]);

  const { previous, current, flips } = state;
  const flipping = flips > 0;
  const style = { "--flap-ms": `${current === target ? LAST_FLAP_MS : FLAP_MS}ms` } as CSSProperties;

  return (
    <span className="flip-tile" style={style}>
      {/* Static halves: the new digit's top is uncovered as the old top falls
          away; the old digit's bottom stays until the new bottom lands on it. */}
      <span className="flip-half flip-half-top">
        <span>{current}</span>
      </span>
      <span className="flip-half flip-half-bottom">
        <span>{flipping ? previous : current}</span>
      </span>
      {flipping && (
        <>
          <span key={`t${flips}`} className="flip-half flip-half-top flip-flap-top">
            <span>{previous}</span>
          </span>
          <span key={`b${flips}`} className="flip-half flip-half-bottom flip-flap-bottom">
            <span>{current}</span>
          </span>
        </>
      )}
    </span>
  );
}

export function FlipDay({ day, label }: { day: number; label: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [phase, setPhase] = useState<Phase>("still");

  useEffect(() => {
    const element = ref.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!element || reduced || typeof IntersectionObserver !== "function") return;

    setPhase("armed");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setPhase("rolling");
        observer.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const tens = Math.floor(day / 10);
  const units = day % 10;

  return (
    <span ref={ref} className="inline-flex" dir="ltr">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="flex gap-[3px]">
        <FlipDigit target={tens} phase={phase} />
        <FlipDigit target={units} phase={phase} />
      </span>
    </span>
  );
}

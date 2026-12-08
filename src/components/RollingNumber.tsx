import { useEffect, useRef, useState } from "react";

/**
 * Digits that roll, odometer-style, to whatever `value` they're given: each
 * figure is a window over a strip of 0-9 that slides into place (styles in
 * styles.css, under "Rolling digits"). Anything that isn't a digit is set as
 * it is.
 *
 * Decoration only -- hidden from screen readers, so whoever uses it says the
 * number once in text of its own.
 */
export function RollingNumber({
  value,
  className = "",
  instant = false,
}: {
  value: string;
  className?: string;
  /** Jump straight to `value` instead of rolling to it. */
  instant?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      dir="ltr"
      className={"odo " + (instant ? "odo-instant " : "") + className}
    >
      {[...value].map((char, index) =>
        /\d/.test(char) ? (
          <span key={index} className="odo-digit">
            <span className="odo-strip" style={{ transform: `translateY(-${char}em)` }}>
              {"0123456789".split("").map((n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          </span>
        ) : (
          <span key={index}>{char}</span>
        ),
      )}
    </span>
  );
}

/**
 * A number that rolls up from zero the first time it scrolls into view.
 *
 * The server renders the finished number, so the page reads right before any
 * script runs; visitors who asked for reduced motion keep it as it is.
 */
export function RollInNumber({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  const [instant, setInstant] = useState(false);

  useEffect(() => {
    const element = ref.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!element || reduced || typeof IntersectionObserver !== "function") return;

    // Wound back to zero without rolling there, then rolled up once seen.
    setInstant(true);
    setShown(value.replace(/\d/g, "0"));
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setInstant(false);
        setShown(value);
      },
      // Starts the moment any of it shows, so a number peeking in at the
      // bottom of the screen is never left sitting at zero.
      { threshold: 0 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [value]);

  return (
    <span ref={ref} className="inline-flex">
      <RollingNumber value={shown} instant={instant} className={className} />
    </span>
  );
}

import { useEffect, useState } from "react";

export type Slide = { src: string; srcSet?: string };

/** How long each image stays before fading to the next. */
const SLIDE_MS = 5000;

/**
 * A page's featured images, stacked in one box and crossfading to the next
 * every five seconds, in the order editors dragged them into in the admin. A
 * single image just sits there. Fills its parent, which sets the size: give it
 * a positioned box with a height.
 *
 * With `zoom`, each image settles slowly from a slight enlargement while it is
 * shown (.backdrop-zoom in styles.css), starting again each time it comes
 * round. Holds on the first image for visitors who ask for less motion.
 */
export function Slideshow({
  slides,
  alt = "",
  sizes,
  imgClassName = "",
  zoom = false,
  priority = false,
}: {
  slides: Slide[];
  alt?: string;
  sizes: string;
  imgClassName?: string;
  zoom?: boolean;
  /** The first image is the largest thing on screen: fetch it first. */
  priority?: boolean;
}) {
  // Counts every change, so the one fading out is always the one before.
  const [step, setStep] = useState(0);
  const count = slides.length;
  const active = count > 0 ? step % count : 0;
  // The one fading out, kept zoomed so it doesn't jump while it goes.
  const previous = step > 0 ? (step - 1) % count : null;

  useEffect(() => {
    if (count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setStep((s) => s + 1), SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  return (
    <>
      {slides.map((slide, i) => {
        const shown = i === active;
        return (
          <img
            key={slide.src + i}
            src={slide.src}
            srcSet={slide.srcSet}
            sizes={sizes}
            alt={shown ? alt : ""}
            aria-hidden={shown ? undefined : true}
            fetchPriority={priority && i === 0 ? "high" : undefined}
            loading={i === 0 ? undefined : "lazy"}
            className={
              "absolute inset-0 h-full w-full object-cover transition-opacity duration-[1500ms] ease-in-out " +
              (shown ? "opacity-100 " : "opacity-0 ") +
              (zoom && (shown || i === previous) ? "backdrop-zoom " : "") +
              imgClassName
            }
          />
        );
      })}
    </>
  );
}

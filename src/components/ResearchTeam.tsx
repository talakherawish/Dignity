import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  mapPayloadParticipant,
  ParticipantModal,
  type Participant,
} from "@/components/ParticipantModal";
import { FormattedText } from "@/components/RichText";
import type { PayloadParticipant } from "@/lib/payload";

/** How fast the row drifts, in pixels a second. */
const SPEED = 35;

/**
 * The people on a research line, above its outputs: portrait cards with serif names, picked
 * in the admin (the research line's People section). When they all fit across
 * the page they sit still, centred. When they don't, the row drifts sideways in
 * a loop -- paused while the pointer or keyboard is on it, and replaced by a
 * row you scroll yourself for anyone who has asked their device for less
 * motion. Clicking a card opens the same profile pop-up as the Working Group
 * page.
 */
export function ResearchTeam({ people }: { people: PayloadParticipant[] }) {
  const { lang, isArabic } = useLanguage();
  const [selected, setSelected] = useState<Participant | null>(null);
  const members = people.map(mapPayloadParticipant);

  const viewportRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [groupWidth, setGroupWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const onChange = () => setReducedMotion(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    const group = groupRef.current;
    if (!viewport || !group) return;
    const measure = () => {
      setViewportWidth(viewport.clientWidth);
      setGroupWidth(group.offsetWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(group);
    return () => observer.disconnect();
  }, [members.length]);

  if (members.length === 0) return null;

  const fits = groupWidth > 0 && groupWidth <= viewportWidth;
  const moving = groupWidth > 0 && !fits && !reducedMotion;
  const scrollable = groupWidth > 0 && !fits && reducedMotion;

  const cards = (copy: "first" | "second") =>
    members.map((person) => (
      // Spacing as padding on each card rather than a gap between them, so
      // the second copy starts exactly one card-width after the first ends.
      <div key={`${copy}-${person.id}`} className="shrink-0 px-3 sm:px-4">
        <button
          type="button"
          onClick={() => setSelected(person)}
          tabIndex={copy === "second" ? -1 : undefined}
          className="group flex w-36 sm:w-44 flex-col text-start focus:outline-none"
        >
          {/* A portrait plate, as in a faculty directory, with the name set
              under it like a caption. The focus outline has no transition, so
              it shows the moment the card is reached by keyboard. */}
          <div className="aspect-[3/4] w-full overflow-hidden rounded-sm border border-border bg-secondary transition-[border-color] duration-200 group-hover:border-accent/60 group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent">
            {person.photo ? (
              <img
                src={person.photo}
                srcSet={person.photoSrcSet}
                sizes="176px"
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-serif text-5xl text-muted-foreground/70">
                {(lang === "ar" ? person.nameAr : person.name).charAt(0)}
              </div>
            )}
          </div>
          <div className="font-serif text-base sm:text-lg text-primary mt-3 leading-snug transition-colors group-hover:text-accent">
            {lang === "ar" ? person.nameAr : person.name}
          </div>
          <div
            className={
              "font-serif text-[13px] text-muted-foreground mt-0.5 leading-snug line-clamp-2" +
              (isArabic ? "" : " italic")
            }
          >
            <FormattedText
              rich={lang === "ar" ? person.titleRichAr : person.titleRich}
              text={lang === "ar" ? person.titleAr : person.title}
            />
          </div>
        </button>
      </div>
    ));

  // Fades the row out at both edges while it drifts, so cards slide in and out
  // rather than being cut off.
  const edgeFade = "linear-gradient(to right, transparent, black 8%, black 92%, transparent)";

  return (
    <section className="mt-16">
      <h2 className="font-serif text-4xl md:text-5xl text-primary mb-8">
        {isArabic ? "فريق البحث" : "Research Team"}
      </h2>

      <div
        ref={viewportRef}
        className={
          "team-marquee-viewport py-2 " +
          (scrollable ? "overflow-x-auto scrollbar-none" : "overflow-hidden")
        }
        style={moving ? { maskImage: edgeFade, WebkitMaskImage: edgeFade } : undefined}
      >
        <div
          className={moving ? "team-marquee" : "flex " + (scrollable ? "w-max" : "justify-center")}
          style={
            moving
              ? ({ "--team-marquee-duration": `${groupWidth / SPEED}s` } as CSSProperties)
              : undefined
          }
        >
          <div ref={groupRef} className="flex shrink-0">
            {cards("first")}
          </div>
          {moving && (
            <div className="flex shrink-0" aria-hidden="true" inert>
              {cards("second")}
            </div>
          )}
        </div>
      </div>

      {selected && <ParticipantModal participant={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

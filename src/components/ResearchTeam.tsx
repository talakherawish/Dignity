import { useEffect, useState, type CSSProperties } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  mapPayloadParticipant,
  ParticipantModal,
  type Participant,
} from "@/components/ParticipantModal";
import { FormattedText } from "@/components/RichText";
import type { PayloadParticipant } from "@/lib/payload";

/** Up to this many people sit still in a grid; any more and the row moves. */
const MAX_STILL = 8;

/** Seconds each card adds to one full loop of the moving row. */
const SECONDS_PER_CARD = 5;

/**
 * The people on a research line, above its outputs: round photo cards, picked
 * in the admin (the research line's People section), in the order picked.
 *
 * Up to MAX_STILL people sit still, centred, wrapping onto as many rows as they
 * need. More than that and they become one row that drifts sideways by itself
 * in a loop -- paused while the pointer or keyboard is on it, reversed in
 * Arabic, and back to the still grid for anyone who has asked their device
 * for less motion. Clicking a card opens the same profile pop-up as the
 * Working Group page.
 */
export function ResearchTeam({ people }: { people: PayloadParticipant[] }) {
  const { lang, isArabic } = useLanguage();
  const [selected, setSelected] = useState<Participant | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const members = people.map(mapPayloadParticipant);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(query.matches);
    const onChange = () => setReducedMotion(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  if (members.length === 0) return null;

  const moving = members.length > MAX_STILL && !reducedMotion;

  const card = (person: Participant, copy?: boolean) => (
    <button
      type="button"
      onClick={() => setSelected(person)}
      tabIndex={copy ? -1 : undefined}
      className="group flex w-32 sm:w-40 flex-col items-center text-center focus:outline-none"
    >
      <div className="h-24 w-24 sm:h-32 sm:w-32 rounded-full overflow-hidden bg-secondary shadow-sm ring-1 ring-border group-hover:ring-2 group-hover:ring-accent/50 group-focus-visible:ring-2 group-focus-visible:ring-accent">
        {person.photo ? (
          <img
            src={person.photo}
            srcSet={person.photoSrcSet}
            sizes="128px"
            alt=""
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center font-serif text-3xl sm:text-4xl text-muted-foreground">
            {(lang === "ar" ? person.nameAr : person.name).charAt(0)}
          </div>
        )}
      </div>
      <div className="font-semibold text-sm text-primary mt-3 leading-snug transition-colors group-hover:text-accent">
        {lang === "ar" ? person.nameAr : person.name}
      </div>
      <div className="text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2">
        <FormattedText
          rich={lang === "ar" ? person.titleRichAr : person.titleRich}
          text={lang === "ar" ? person.titleAr : person.title}
        />
      </div>
    </button>
  );

  // Spacing as padding on each card rather than a gap between them, so the
  // second copy of the row starts exactly one card-width after the first ends.
  const row = (copy?: boolean) => (
    <div className="flex shrink-0" aria-hidden={copy || undefined} inert={copy || undefined}>
      {members.map((person) => (
        <div key={person.id} className="shrink-0 px-3 sm:px-4">
          {card(person, copy)}
        </div>
      ))}
    </div>
  );

  // Fades the moving row out at both edges, so cards slide in and out rather
  // than being cut off.
  const edgeFade = "linear-gradient(to right, transparent, black 8%, black 92%, transparent)";

  return (
    <section className="mt-16">
      <h2 className="font-serif text-4xl md:text-5xl text-primary mb-8">
        {isArabic ? "فريق البحث" : "Research Team"}
      </h2>

      {moving ? (
        <div
          className="team-marquee-viewport overflow-hidden py-2"
          style={{ maskImage: edgeFade, WebkitMaskImage: edgeFade }}
        >
          <div
            className="team-marquee"
            style={
              {
                "--team-marquee-duration": `${members.length * SECONDS_PER_CARD}s`,
              } as CSSProperties
            }
          >
            {row()}
            {row(true)}
          </div>
        </div>
      ) : (
        <ul className="flex flex-wrap justify-center gap-x-6 gap-y-10 sm:gap-x-8">
          {members.map((person) => (
            <li key={person.id}>{card(person)}</li>
          ))}
        </ul>
      )}

      {selected && <ParticipantModal participant={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

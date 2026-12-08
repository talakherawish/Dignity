import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  mapPayloadParticipant,
  ParticipantModal,
  type Participant,
} from "@/components/ParticipantModal";
import { FormattedText } from "@/components/RichText";
import type { PayloadParticipant } from "@/lib/payload";

/**
 * The people on a research line, above its outputs: round photo cards, picked
 * in the admin (the research line's People section), in the order picked.
 * They sit still, centred, wrapping onto as many rows as they need. Clicking a
 * card opens the same profile pop-up as the Working Group page.
 */
export function ResearchTeam({ people }: { people: PayloadParticipant[] }) {
  const { lang, isArabic } = useLanguage();
  const [selected, setSelected] = useState<Participant | null>(null);
  const members = people.map(mapPayloadParticipant);

  if (members.length === 0) return null;

  return (
    <section className="mt-16">
      <h2 className="font-serif text-4xl md:text-5xl text-primary mb-8">
        {isArabic ? "فريق البحث" : "Research Team"}
      </h2>

      <ul className="flex flex-wrap justify-center gap-x-6 gap-y-10 sm:gap-x-8">
        {members.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              onClick={() => setSelected(person)}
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
          </li>
        ))}
      </ul>

      {selected && <ParticipantModal participant={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

import { useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  mapPayloadParticipant,
  ParticipantModal,
  type Participant,
} from "@/components/ParticipantModal";
import type { PayloadParticipant } from "@/lib/payload";

/**
 * The people on a research line, shown as the last group under Outputs: one
 * plain card per person with just their name, no photo, in the order picked in
 * the admin (the research line's People section). Clicking a card opens the
 * same profile pop-up as the Working Group page.
 */
export function WorkingGroupList({ people }: { people: PayloadParticipant[] }) {
  const { lang } = useLanguage();
  const [selected, setSelected] = useState<Participant | null>(null);
  const members = people.map(mapPayloadParticipant);

  return (
    <>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {members.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              onClick={() => setSelected(person)}
              className="w-full h-full rounded-lg border border-border bg-card px-5 py-4 text-start font-semibold text-primary shadow-sm transition-colors hover:border-accent/50 hover:text-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {lang === "ar" ? person.nameAr : person.name}
            </button>
          </li>
        ))}
      </ul>

      {selected && <ParticipantModal participant={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

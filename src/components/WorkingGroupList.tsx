import { useState } from "react";
import { ParticipantCard } from "@/components/ParticipantCard";
import { ParticipantModal, type Participant } from "@/components/ParticipantModal";
import { mapPayloadParticipant } from "@/lib/participants";
import type { PayloadParticipant } from "@/lib/payload";

/**
 * The people on a research line, shown as the last group under Outputs: the
 * same cards as the Working Group page (name and role, no photo), centred, in
 * the order picked in the admin (the research line's Working Group section).
 * Clicking a card opens the same profile pop-up as that page.
 */
export function WorkingGroupList({ people }: { people: PayloadParticipant[] }) {
  const [selected, setSelected] = useState<Participant | null>(null);
  const members = people.map(mapPayloadParticipant);

  // Fixed column widths on a wrapping, centred row rather than a grid, so a
  // short last row (or a group of one or two) sits in the middle.
  return (
    <>
      <ul className="flex flex-wrap justify-center gap-x-6 gap-y-10">
        {members.map((person) => (
          <li
            key={person.id}
            className="flex w-[calc(50%-12px)] sm:w-[calc(33.333%-16px)] lg:w-[calc(25%-18px)]"
          >
            <ParticipantCard participant={person} onClick={() => setSelected(person)} />
          </li>
        ))}
      </ul>

      {selected && <ParticipantModal participant={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

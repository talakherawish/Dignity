import { useLanguage } from "@/contexts/LanguageContext";
import type { Participant } from "@/components/ParticipantModal";
import { FormattedText } from "@/components/RichText";
import { Highlighted } from "@/components/Highlighted";
import type { ParticipantMatch } from "@/lib/participantSearch";

/**
 * One person's card: name and role, no photo, opening their profile pop-up.
 * Shared by the Working Group page (with its search highlighting) and the
 * Working Group section of a research line's Outputs.
 */
export function ParticipantCard({
  participant,
  onClick,
  needles = [],
  match = {},
}: {
  participant: Participant;
  onClick: () => void;
  needles?: string[];
  match?: ParticipantMatch;
}) {
  const { lang, isArabic } = useLanguage();
  const isAr = lang === "ar";
  const role = isAr ? participant.titleAr : participant.title;
  return (
    <button
      onClick={onClick}
      className="group text-center border border-border rounded-md overflow-hidden bg-card hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.3)] transition-shadow duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] cursor-pointer w-full flex flex-col"
    >
      {/* The grid never shows a photo, even when one exists — it only
          appears in the modal once someone clicks through. Keeps every card
          the same compact height regardless of who has a picture on file. */}
      <div className="px-4 py-4 flex-1">
        <div className="font-serif text-base text-primary leading-tight group-hover:text-accent transition-colors duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)]">
          <Highlighted text={isAr ? participant.nameAr : participant.name} needles={needles} />
        </div>
        <div className="text-xs text-muted-foreground mt-1">
          {needles.length > 0 ? (
            <Highlighted text={role} needles={needles} />
          ) : (
            <FormattedText
              rich={isAr ? participant.titleRichAr : participant.titleRich}
              text={role}
            />
          )}
          {match.roleLabel && (
            <>
              {" · "}
              <mark className="search-mark rounded-sm">{match.roleLabel}</mark>
            </>
          )}
        </div>
        {/* Why a bio search found them: the words around the match. */}
        {match.bioSnippet && (
          <p
            className="mt-2 text-[11px] leading-relaxed text-muted-foreground/90 text-start"
            dir={isArabic ? "rtl" : "ltr"}
          >
            <Highlighted text={match.bioSnippet} needles={needles} />
          </p>
        )}
        <div className="text-[11px] font-medium text-green-600 mt-1.5 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)]">
          {isArabic ? "اضغط لقراءة المزيد" : "Click to read more"}
        </div>
      </div>
    </button>
  );
}

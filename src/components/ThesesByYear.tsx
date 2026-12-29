import { useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { DownloadMenu } from "@/components/DownloadMenu";
import { ParticipantLink } from "@/components/ParticipantModal";
import type { DisplayPublication } from "@/components/PublicationsPage";
import { FormattedText } from "@/components/RichText";
import { RollingNumber } from "@/components/RollingNumber";
import { TranslationNotice } from "@/components/TranslationNotice";
import { useLanguage } from "@/contexts/LanguageContext";
import { openFileInNewTab, resolveAttachment } from "@/lib/payload";

/**
 * The Theses page: no covers, newest year first. One large year stays in place
 * while the theses scroll past, and its digits roll to each year as that
 * year's theses reach the middle of the screen -- beside them on a wide
 * screen, above them on a narrow one.
 */

type YearGroup = { year: string; items: DisplayPublication[] };

function groupByYear(items: DisplayPublication[]): YearGroup[] {
  const time = (item: DisplayPublication) => new Date(item.date).getTime() || 0;
  const groups: YearGroup[] = [];
  for (const item of [...items].sort((a, b) => time(b) - time(a))) {
    const year = time(item) ? String(new Date(item.date).getFullYear()) : "";
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.items.push(item);
    else groups.push({ year, items: [item] });
  }
  return groups;
}

const EASE = "duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none";
/** On a wide screen the year and each title sit in boxes of this one height (two
 * lines of title), centred in them, so the year is level with the title. */
const TITLE_BOX = "lg:flex lg:min-h-[5.75rem] lg:items-center";
const PILL = `inline-flex h-9 items-center gap-2 rounded-full border border-foreground/30 px-5 text-sm text-primary transition-colors ${EASE} hover:border-accent hover:text-accent`;

export function ThesesByYear({ theses }: { theses: DisplayPublication[] }) {
  const { isArabic } = useLanguage();
  const groups = groupByYear(theses);
  const sections = useRef<(HTMLElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const count = groups.length;

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      // The last year whose theses have come up past the middle of the screen.
      let current = 0;
      for (let i = 0; i < count; i++) {
        const top = sections.current[i]?.getBoundingClientRect().top;
        if (top !== undefined && top <= window.innerHeight * 0.55) current = i;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [count]);

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      // Equal space either side of the theses puts them in the middle of the page;
      // the year takes the space before them.
      className="mx-auto max-w-2xl lg:grid lg:max-w-none lg:grid-cols-[1fr_minmax(0,36rem)_1fr] lg:gap-x-12 xl:grid-cols-[1fr_minmax(0,42rem)_1fr]"
    >
      {/* Decoration: each year is also its own section's heading, below. */}
      <div
        aria-hidden="true"
        className={`sticky top-[65px] z-10 self-start bg-background py-3 font-serif text-5xl leading-none text-primary sm:top-[85px] sm:text-6xl lg:top-[30vh] lg:justify-self-end lg:py-0 ${TITLE_BOX}`}
      >
        <RollingNumber value={groups[Math.min(active, count - 1)]?.year ?? ""} />
      </div>
      <div>
        {groups.map((group, index) => (
          <section
            key={group.year || "undated"}
            ref={(el) => {
              sections.current[index] = el;
            }}
            // Tall enough that each year has its own moment, even with one thesis.
            className="flex min-h-[45vh] flex-col justify-center gap-12 py-10 lg:min-h-[55vh] lg:justify-start lg:pt-0"
          >
            <h2 className="sr-only">{group.year || (isArabic ? "بلا تاريخ" : "Undated")}</h2>
            {group.items.map((thesis) => (
              <Thesis key={thesis.id} thesis={thesis} />
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}

function Thesis({ thesis }: { thesis: DisplayPublication }) {
  const { t, isArabic } = useLanguage();
  const title = (isArabic && thesis.titleAr) || thesis.title;
  const titleRich = isArabic && thesis.titleAr ? thesis.titleRichAr : thesis.titleRich;
  const typedAuthor = (isArabic && thesis.authorAr) || thesis.author;
  const people = thesis.authorParticipants ?? [];
  const file = resolveAttachment(thesis.fileUrl, thesis.fileUrlAr, isArabic);
  const link = resolveAttachment(thesis.linkUrl, thesis.linkUrlAr, isArabic);
  const arFile = isArabic && !!thesis.fileUrlAr;
  const type = arFile ? thesis.fileMimeTypeAr : thesis.fileMimeType;
  const heading = <FormattedText rich={titleRich} text={title} />;

  return (
    <article>
      <h3
        className={`font-serif text-2xl leading-snug text-pretty break-words text-primary sm:text-3xl sm:leading-snug lg:text-2xl lg:leading-snug xl:text-3xl xl:leading-snug ${TITLE_BOX}`}
      >
        {file.value ? (
          <button
            type="button"
            onClick={() => openFileInNewTab(file.value!, type)}
            className={`cursor-pointer text-start transition-colors ${EASE} hover:text-accent`}
          >
            {heading}
          </button>
        ) : (
          heading
        )}
      </h3>
      {(people.length > 0 || typedAuthor) && (
        <p className="mt-3 font-serif text-base text-muted-foreground">
          {people.map((person, index) => (
            <span key={person.id}>
              {index > 0 && (isArabic ? "، " : ", ")}
              <ParticipantLink
                id={person.id}
                className="underline-offset-2 hover:text-accent hover:underline"
              >
                {(isArabic && person.nameAr) || person.name}
              </ParticipantLink>
            </span>
          ))}
          {people.length > 0 && typedAuthor && (isArabic ? " و" : " and ")}
          {typedAuthor}
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {file.value && (
          <>
            <button
              type="button"
              onClick={() => openFileInNewTab(file.value!, type)}
              className={PILL}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {isArabic ? "اقرأ الرسالة" : "Read the thesis"}
            </button>
            <DownloadMenu
              pill
              buttonClass={PILL}
              fileUrl={file.value}
              fileName={arFile ? thesis.fileNameAr : thesis.fileName}
              fileMimeType={type}
              fileSize={arFile ? thesis.fileSizeAr : thesis.fileSize}
              otherFormats={thesis.otherFormats}
              label={t("publications.download")}
            />
          </>
        )}
        {link.value && (
          <a href={link.value} target="_blank" rel="noopener noreferrer" className={PILL}>
            <ExternalLink className="h-3.5 w-3.5" />
            {isArabic ? "افتح الرابط" : "Open link"}
          </a>
        )}
        {!file.value && !link.value && (file.missing || link.missing) && (
          <TranslationNotice compact />
        )}
      </div>
    </article>
  );
}

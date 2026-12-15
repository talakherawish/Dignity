import { Fragment, useEffect, useRef, useState } from "react";
import { ForumAdditionalInfo } from "@/components/ForumAdditionalInfo";
import { hasAdditionalInfo } from "@/lib/forums";
import { FormattedText, RichText } from "@/components/RichText";
import { RollInNumber } from "@/components/RollingNumber";
import { TranslationNotice } from "@/components/TranslationNotice";
import { useLanguage, type TranslationKey } from "@/contexts/LanguageContext";
import {
  arabicDualMonthName,
  formatDate,
  hasProse,
  mediaSrcSet,
  mediaUrl,
  type ForumType,
  type PayloadActivity,
  type PayloadMedia,
  formatted,
  type Formatted,
} from "@/lib/payload";

const FORUM_TYPE_LABEL_KEY: Record<ForumType, TranslationKey> = {
  seminar: "forums.type.seminar",
  roundtable: "forums.type.roundtable",
  workshop: "forums.type.workshop",
  conference: "forums.type.conference",
  encounters: "forums.type.encounters",
};

/**
 * A dated ledger of activities: meetings, seminars, and anything else in
 * Activities that is an event on a day.
 *
 * These pages used to be a stack of bordered cards with the date set smaller
 * than the body text and the title at 14px, and the write-up, the photographs
 * and everything else the entry carried were fetched and then never rendered.
 * Here the day leads, each year opens with its own numeral and rule, and
 * pressing a row opens it in place.
 *
 * Everything except the date and the title lives inside the row. An entry may
 * carry a write-up, photographs, attached files, the people who took part, or
 * none of it, and hoisting any of that into the list would leave the rows as
 * ragged as the entries are uneven.
 */

type Lang = "en" | "ar";

/**
 * The date, split into parts.
 *
 * `formatDate` returns one finished string, which suits a card but not this
 * page — the day is set several times the size of the month beside it, so the
 * two have to arrive separately. `numberingSystem: "latn"` matches
 * `formatDate`: the client asked for Western digits (1234) even in the
 * Arabic month name's own locale, not ar-EG's default Arabic-Indic (١٢٣٤).
 * The Arabic month uses the same dual MSA/Levantine name as `formatDate`.
 */
function dateParts(iso: string, lang: Lang) {
  const locale = lang === "ar" ? "ar-EG" : "en-US";
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return null;
  return {
    day: date.toLocaleDateString(locale, { day: "numeric", numberingSystem: "latn" }),
    month:
      lang === "ar"
        ? arabicDualMonthName(date.getMonth())
        : date.toLocaleDateString(locale, { month: "long" }),
    year: date.toLocaleDateString(locale, { year: "numeric", numberingSystem: "latn" }),
    yearKey: date.getFullYear(),
  };
}

type YearGroup = { key: number; label: string; items: PayloadActivity[] };

/**
 * Consecutive runs of the same year, in the order the API returned them
 * (newest first). Sequential rather than keyed by year so the existing sort is
 * carried through untouched.
 */
function groupByYear(items: PayloadActivity[], lang: Lang): YearGroup[] {
  const groups: YearGroup[] = [];
  for (const item of items) {
    const parts = dateParts(item.date, lang);
    const key = parts?.yearKey ?? 0;
    const previous = groups[groups.length - 1];
    if (previous && previous.key === key) previous.items.push(item);
    else groups.push({ key, label: parts?.year ?? "", items: [item] });
  }
  return groups;
}

type Figure = { url: string; srcSet?: string; alt: string; caption?: Formatted };

/** The featured image first, then the gallery, skipping anything unresolved. */
function figuresOf(item: PayloadActivity, lang: Lang): Figure[] {
  const figures: Figure[] = [];
  const add = (media: PayloadMedia | undefined, caption?: Formatted) => {
    const url = mediaUrl(media);
    if (!url) return;
    figures.push({
      url,
      srcSet: mediaSrcSet(media),
      alt: media?.alt ?? "",
      caption: caption?.text.trim() ? caption : undefined,
    });
  };

  add(item.image);
  for (const entry of item.gallery ?? []) {
    add(entry.image, formatted(entry, "caption", lang === "ar"));
  }
  return figures;
}

/** Plus that turns into a cross. Shared with BibliographyBrowser's entries. */
export function ToggleMark({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-colors duration-300 group-hover:border-[color:var(--brand-magenta)] group-hover:text-[color:var(--brand-magenta)]"
    >
      <span className="absolute h-px w-3 bg-current" />
      <span
        className={
          "absolute h-px w-3 bg-current transition-transform duration-300 motion-reduce:transition-none " +
          (open ? "rotate-0" : "rotate-90")
        }
      />
    </span>
  );
}

function ActivityEntry({
  item,
  lang,
  open,
  onToggle,
  entryRef,
}: {
  item: PayloadActivity;
  lang: Lang;
  open: boolean;
  onToggle: () => void;
  /** Deep-link target (see `ActivityLedger`'s `initialOpenId`) scrolls to this. */
  entryRef?: (el: HTMLLIElement | null) => void;
}) {
  const { t } = useLanguage();
  const isArabic = lang === "ar";
  const title = formatted(item, "title", isArabic);

  // Prose is read from the visitor's own language only. A title still falls
  // back, because every entry has one and a row cannot be blank -- but handing
  // an Arabic reader a paragraph of English, unannounced, is worse than
  // telling them the translation is coming.
  const body = isArabic ? item.contentAr : item.content;
  const figures = figuresOf(item, lang);
  const parts = dateParts(item.date, lang);

  // Untagged items (not yet given a Forum Type in the admin) show nothing
  // here rather than guessing.
  const typeLabel = item.forumType ? t(FORUM_TYPE_LABEL_KEY[item.forumType]) : null;

  const prose = hasProse(body);
  const untranslated = !prose && hasProse(isArabic ? item.content : item.contentAr);

  // An entry with nothing behind it is a line of text, not a control: no
  // toggle, no pointer, nothing to press that would then do nothing. An entry
  // written up in the other language still opens, to say so, and so does one
  // whose only content is a programme PDF or the people who took part.
  const extras = hasAdditionalInfo(item);
  const expandable = prose || untranslated || figures.length > 0 || extras;
  const panelId = `activity-panel-${item.id}`;
  const titleId = `activity-title-${item.id}`;

  const heading = (
    <div className="grid grid-cols-[3.5rem_1fr] gap-x-4 md:grid-cols-[7rem_1fr_auto] md:gap-x-8">
      <div className="pt-1">
        {parts ? (
          <>
            <span className="block font-serif text-3xl leading-none text-primary md:text-[2.6rem]">
              <span className="sr-only">{parts.day}</span>
              <RollInNumber value={parts.day} />
            </span>
            <span
              className={
                "mt-2 block uppercase tracking-[0.16em] text-[color:var(--brand-magenta)] " +
                // Small uppercase Arabic reads as barely legible at the same
                // size Latin text holds up fine at, so it gets a size step up.
                (isArabic ? "text-[17px] md:text-[15px]" : "text-[10px] md:text-[11px]")
              }
            >
              {parts.month}
            </span>
          </>
        ) : (
          <span className="block text-xs text-muted-foreground">{formatDate(item.date, lang)}</span>
        )}
      </div>

      <div className="min-w-0">
        {typeLabel && (
          <span
            className={
              "mb-1.5 block uppercase tracking-[0.2em] text-[color:var(--brand-magenta)] " +
              (isArabic ? "text-[17px] md:text-[15px]" : "text-[10px]")
            }
          >
            {typeLabel}
          </span>
        )}
        <h3
          id={titleId}
          className={
            "font-serif text-lg leading-snug text-primary transition-colors duration-300 md:text-[1.6rem] " +
            (expandable ? "group-hover:text-[color:var(--brand-magenta)]" : "")
          }
        >
          <FormattedText {...title} />
        </h3>
        {expandable && (
          <span
            className={
              "mt-3 inline-block uppercase tracking-[0.2em] transition-colors duration-300 " +
              (isArabic ? "text-[17px] md:text-[15px] " : "text-[10px] md:text-[11px] ") +
              (open
                ? "text-[color:var(--brand-magenta)]"
                : "text-muted-foreground group-hover:text-[color:var(--brand-magenta)]")
            }
          >
            {open ? (isArabic ? "إغلاق" : "Close") : isArabic ? "التفاصيل" : "Details"}
          </span>
        )}
      </div>

      {expandable && (
        <div className="hidden pt-1 md:block">
          <ToggleMark open={open} />
        </div>
      )}
    </div>
  );

  return (
    /* No rule under each entry: the year rules alone divide the page, and a
       line under every row turned a short list into a stack of boxes. The
       vertical rhythm does the separating instead. */
    // Scrolled to, it stops clear of the site header and the year stuck under it.
    <li
      ref={entryRef}
      className="group relative scroll-mt-[8rem] sm:scroll-mt-[9.5rem] lg:scroll-mt-[11rem]"
    >
      {expandable ? (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="w-full cursor-pointer py-7 text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-magenta)] focus-visible:ring-offset-2 md:py-9"
        >
          {heading}
        </button>
      ) : (
        <div className="py-7 md:py-9">{heading}</div>
      )}

      {expandable && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={titleId}
          inert={!open}
          className={
            "grid transition-[grid-template-rows] duration-500 ease-out motion-reduce:transition-none " +
            (open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
          }
        >
          <div className="overflow-hidden">
            <div className="pb-10 md:ps-[9rem] md:pb-12">
              {/* Photos lead, text follows -- a reader opening an entry sees
                  what happened before reading the write-up of it. */}
              {figures.length > 0 && (
                <div
                  className={
                    "mb-7 grid gap-3 " +
                    (figures.length === 1 ? "grid-cols-1" : "grid-cols-2 md:grid-cols-3")
                  }
                >
                  {figures.map((figure, index) => (
                    <figure key={`${figure.url}-${index}`} className="group/figure">
                      <div className="overflow-hidden rounded-sm border border-border bg-secondary/40">
                        <img
                          src={figure.url}
                          srcSet={figure.srcSet}
                          sizes={
                            figures.length === 1
                              ? "(min-width: 1024px) 760px, 100vw"
                              : "(min-width: 768px) 260px, 50vw"
                          }
                          alt={figure.alt}
                          loading="lazy"
                          // A lone image runs the full width of the column, so
                          // it is also capped in viewport units: a picture
                          // taller than the window cannot be seen at all.
                          className={
                            "w-full object-cover transition-transform duration-700 ease-out group-hover/figure:scale-[1.03] motion-reduce:transition-none " +
                            (figures.length === 1 ? "aspect-[16/9] max-h-[70vh]" : "aspect-[4/3]")
                          }
                        />
                      </div>
                      {figure.caption && (
                        <figcaption className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                          <FormattedText {...figure.caption} />
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              )}
              {hasProse(body) && (
                <RichText
                  value={body}
                  className="space-y-4 text-sm leading-relaxed text-foreground"
                />
              )}
              {untranslated && <TranslationNotice />}
              {extras && (
                <div className="mt-8">
                  <ForumAdditionalInfo item={item} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

function LedgerSkeleton() {
  return (
    <div className="space-y-0">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="flex gap-4 py-9 md:gap-8">
          <div className="h-10 w-12 shrink-0 animate-pulse rounded-sm bg-secondary/50 md:w-20" />
          <div className="flex-1 space-y-3">
            <div className="h-5 w-3/4 animate-pulse rounded-sm bg-secondary/50" />
            <div className="h-3 w-16 animate-pulse rounded-sm bg-secondary/40" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ActivityLedger({
  items,
  isLoading,
  empty,
  initialOpenId,
  bare = false,
}: {
  items: PayloadActivity[];
  isLoading: boolean;
  /** Shown when the collection has nothing published, in the reader's language. */
  empty: string;
  /**
   * Deep-linked from elsewhere (a photo tagged with the activity it's from --
   * see PhotoGallery's "Enter" link) -- opened and scrolled into view once
   * `items` has loaded. Applied once; toggling the entry closed afterward
   * doesn't reopen it.
   */
  initialOpenId?: string;
  /** Leaves out the page-width container, for a page that already has one. */
  bare?: boolean;
}) {
  const { lang, isArabic } = useLanguage();
  const language: Lang = lang === "ar" ? "ar" : "en";
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const entryElements = useRef(new Map<string, HTMLLIElement>());
  const appliedInitialOpen = useRef(false);

  useEffect(() => {
    if (!initialOpenId || appliedInitialOpen.current) return;
    const match = items.some((item) => item.id === initialOpenId);
    if (!match) return;
    appliedInitialOpen.current = true;
    setOpenIds((current) => new Set(current).add(initialOpenId));
    // Wait a frame so the expand transition has laid out before scrolling.
    requestAnimationFrame(() => {
      entryElements.current
        .get(initialOpenId)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }, [initialOpenId, items]);

  const groups = groupByYear(items, language);

  return (
    <section
      className={bare ? "py-8 md:py-12" : "mx-auto max-w-5xl px-4 py-8 sm:px-6 md:py-12 lg:px-8"}
    >
      {isLoading ? (
        <LedgerSkeleton />
      ) : items.length === 0 ? (
        <p className="border-t border-border py-16 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      ) : (
        // The years and their lists are siblings, all in this one box, so each
        // year sticks under the site header for as long as the list lasts and
        // the next year, coming up behind it, slides over it and takes its
        // place. Inside a box of its own, each year could only stick until the
        // end of its own entries. Its background covers the entries scrolling
        // under it, and the year before it.
        <div dir={isArabic ? "rtl" : "ltr"}>
          {groups.map((group, index) => (
            <Fragment key={group.key}>
              <div
                className={
                  "sticky top-[65px] z-10 flex items-baseline gap-4 bg-background pt-3 pb-2 sm:top-[85px] md:gap-6 lg:top-[106px] " +
                  (index > 0 ? "mt-10" : "")
                }
              >
                <h2 className="font-serif text-4xl leading-none text-primary/20 md:text-5xl">
                  <span className="sr-only">{group.label}</span>
                  <RollInNumber value={group.label} />
                </h2>
                <span aria-hidden="true" className="h-px flex-1 bg-border" />
              </div>
              <ul>
                {group.items.map((item) => (
                  <ActivityEntry
                    key={item.id}
                    item={item}
                    lang={language}
                    open={openIds.has(item.id)}
                    entryRef={(el) => {
                      if (el) entryElements.current.set(item.id, el);
                      else entryElements.current.delete(item.id);
                    }}
                    onToggle={() =>
                      setOpenIds((current) => {
                        const next = new Set(current);
                        if (next.has(item.id)) {
                          next.delete(item.id);
                        } else {
                          next.add(item.id);
                        }
                        return next;
                      })
                    }
                  />
                ))}
              </ul>
            </Fragment>
          ))}
        </div>
      )}
    </section>
  );
}

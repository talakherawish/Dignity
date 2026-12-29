import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Maximize2 } from "lucide-react";
import { ImageViewer } from "@/components/ImageViewer";
import { PageLayout } from "@/components/PageLayout";
import { Reveal } from "@/components/Reveal";
import { useLanguage } from "@/contexts/LanguageContext";
import { getField, getFormatted, mapPayloadNews, type Article } from "@/data/articles";
import { FormattedText } from "@/components/RichText";
import { ParticipantModal, type Participant } from "@/components/ParticipantModal";
import { mapPayloadParticipant } from "@/lib/participants";
import {
  mediaSrcSet,
  mediaUrl,
  populated,
  youtubeThumbnail,
  type PayloadMedia,
  type PayloadPublication,
} from "@/lib/payload";
import { homepageQuery, newsQuery, participantsQuery, publicationsQuery } from "@/lib/queries";

/**
 * Shared by every "one screen" section on this page: the hero and News &
 * Announcements. The header is sticky and sits in normal flow above
 * whichever of these comes first -- it never overlaps them -- so both
 * sections need the same reduced height (100svh minus the header's own
 * height at each breakpoint) to actually look like "one screen"
 * consistently, rather than the hero being shorter than News by exactly
 * the header's height.
 */
const FULL_SCREEN_SECTION =
  "h-[calc(100svh-62px)] sm:h-[calc(100svh-82px)] lg:h-[calc(100svh-103px)]";

/**
 * Where the hero pins itself: directly under the sticky header, i.e. the same
 * 62px / 82px / 103px FULL_SCREEN_SECTION subtracts. Pinning at top-0 instead
 * would tuck the top of the video behind the header.
 */
const STICK_BELOW_HEADER = "top-[62px] sm:top-[82px] lg:top-[103px]";

/**
 * The hero video, at the two sizes HeroVideo picks between. Bump the ?v= on
 * whichever one is replaced: the filenames stay the same, so without it
 * browsers and the CDN keep serving the cut they already cached.
 */
const HERO_VIDEO_LARGE = "/landing.mp4?v=5";
const HERO_VIDEO_SMALL = "/landing-720.mp4?v=5";

/**
 * Phones: every homepage section is at least one screen, like the hero, so
 * the page reads as a sequence of screens rather than short bands of mixed
 * heights. A minimum, not a fixed height -- see NEWS_SECTION_HEIGHT for why
 * News can't be capped at one screen there.
 */
const PHONE_SCREEN_MIN = "min-h-[calc(100svh-62px)] sm:min-h-0";

/**
 * Posters is exactly one screen at every width, like the hero. On a phone the
 * card row keeps its own short explicit height (see the h-[48svh] comment
 * below) and the section centres it, rather than stretching the cards to fill
 * the screen -- a full-height 3:4 card would be wider than the phone.
 */
const POSTERS_SECTION_HEIGHT = FULL_SCREEN_SECTION;

/**
 * News & Announcements is only a fixed one screen from md: up, where the image
 * and the headline list sit side by side. On a phone they stack: a wrapping
 * two-line section title, a cover image and four multi-line headlines add up
 * to well more than one screen, so a fixed height there just makes the list
 * overflow its box (centred, so it spilled up underneath the image and off
 * the bottom). Below md it is at least one screen and otherwise as tall as
 * its content.
 */
const NEWS_SECTION_HEIGHT = `${PHONE_SCREEN_MIN} md:h-[calc(100svh-82px)] lg:h-[calc(100svh-103px)]`;

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(homepageQuery),
      context.queryClient.ensureQueryData(newsQuery),
      context.queryClient.ensureQueryData(participantsQuery),
      context.queryClient.ensureQueryData(publicationsQuery("posters")),
    ]);
  },
  head: () => ({
    meta: [
      {
        name: "description",
        content:
          "Dignity is an academic initiative dedicated to research, dialogue, and the advancement of human dignity.",
      },
    ],
  }),
  component: Home,
});

// ── Latest news and announcements: covers beside headlines ────────────────
/**
 * The text list: a static, numbered list of entries shown by title only.
 * Nothing here rotates -- it's a plain index, not a slideshow. Which physical side it renders on depends on language --
 * see LatestNewsAndAnnouncements below.
 */
const HEADLINE_COUNT = 4;

/** The other half: the entries with a cover image, cycling on their own clock. */
const CAROUSEL_COUNT = 6;
const CAROUSEL_INTERVAL_MS = 5000;
/** How often to look again when the next cover is still downloading at its turn. */
const CAROUSEL_RETRY_MS = 250;

/** Numbers as 01, 02, ... in Western digits even beside Arabic text -- the
 * client asked not to use ar-EG's default Arabic-Indic numerals (١٢٣٤). */
function ordinal(index: number, isArabic: boolean): string {
  return (index + 1).toLocaleString(isArabic ? "ar-EG" : "en-US", {
    minimumIntegerDigits: 2,
    numberingSystem: "latn",
  });
}

function HeadlineList({
  articles,
  onPoint,
}: {
  articles: Article[];
  /** Told which headline the mouse or keyboard is on, null once it leaves. */
  onPoint?: (id: string | null) => void;
}) {
  const { lang, isArabic } = useLanguage();

  if (articles.length === 0) return null;

  return (
    <div className="flex h-full min-h-0 flex-col justify-center" dir={isArabic ? "rtl" : "ltr"}>
      <ul
        className="divide-y divide-border"
        onPointerLeave={() => onPoint?.(null)}
        onBlur={() => onPoint?.(null)}
      >
        {articles.map((article, index) => (
          <li key={article.id}>
            <Link
              to="/media/news"
              search={{ id: article.id }}
              // Mouse only: a tap reports an "enter" too, on its way to the article.
              onPointerEnter={(e) => e.pointerType === "mouse" && onPoint?.(article.id)}
              onFocus={() => onPoint?.(article.id)}
              className="group flex gap-4 px-2 py-3 transition-colors duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] hover:bg-secondary/30 md:py-4"
            >
              <span className="font-serif text-sm tabular-nums text-muted-foreground/70">
                {ordinal(index, isArabic)}
              </span>
              <span className="min-w-0">
                <span className="block font-serif text-base leading-snug text-primary transition-colors duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] group-hover:text-[color:var(--brand-magenta)] md:text-lg">
                  <FormattedText {...getFormatted(article, "title", lang)} />
                </span>
                <span className="mt-1.5 block text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                  {getField(article, "date", lang)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Own timer, own index; pointing at a headline in the list beside it also
 * brings up that story's cover (pointedId), if it has one here.
 * Fades between covers rather than sliding, so a portrait next to a landscape
 * cover doesn't lurch the frame sideways as it changes.
 */
/**
 * The crop the editor chose for each screen size (coverFrames sets the
 * variables): the phone one below md:, where the picture sits above the list,
 * and the computer one from md:, where it sits beside it.
 */
const HOME_COVER_CLASSES =
  "[object-position:var(--cover-pos-phone,50%_50%)] [transform-origin:var(--cover-pos-phone,50%_50%)] [transform:var(--cover-zoom-phone,none)] " +
  "md:[object-position:var(--cover-pos-desktop,50%_50%)] md:[transform-origin:var(--cover-pos-desktop,50%_50%)] md:[transform:var(--cover-zoom-desktop,none)]";

function ImageCarousel({
  articles,
  pointedId = null,
}: {
  articles: Article[];
  /** The headline being pointed at in the list beside it: its cover fades in, if it has one here. */
  pointedId?: string | null;
}) {
  const { lang, isArabic } = useLanguage();
  const [index, setIndex] = useState(0);
  // The cover being faded out, kept on the page until the next change.
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const nextImageRef = useRef<HTMLImageElement>(null);
  const pointedImageRef = useRef<HTMLImageElement>(null);
  // Every cover joins the page the first time a headline is pointed at, so
  // the others are ready by the time the mouse reaches them.
  const [allCovers, setAllCovers] = useState(false);
  if (pointedId && !allCovers) setAllCovers(true);
  const [paused, setPaused] = useState(false);
  // The article whose picture is open full size. Held as the article, not the
  // index, so the viewer keeps showing it; the slideshow also stays still
  // while it is open, so closing it lands back on the same cover.
  const [viewing, setViewing] = useState<Article | null>(null);
  const closeViewer = useCallback(() => setViewing(null), []);
  const safeIndex = articles.length > 0 ? index % articles.length : 0;
  const nextIndex = articles.length > 0 ? (safeIndex + 1) % articles.length : 0;

  const pointedIndex = pointedId ? articles.findIndex((a) => a.id === pointedId) : -1;

  // Fades to the pointed-at headline's cover, once it has downloaded.
  useEffect(() => {
    if (pointedIndex < 0 || pointedIndex === safeIndex) return;
    let id: ReturnType<typeof setTimeout>;
    const show = () => {
      if (pointedImageRef.current && !pointedImageRef.current.complete) {
        id = setTimeout(show, 100);
        return;
      }
      setPreviousIndex(safeIndex);
      setIndex(pointedIndex);
    };
    // A short wait, so sweeping the mouse down the list doesn't flicker
    // through every cover on the way.
    id = setTimeout(show, 120);
    return () => clearTimeout(id);
  }, [pointedIndex, safeIndex]);

  // The next cover downloads while the current one is showing, and the change
  // waits for it on a slow connection, so a cover never appears half-loaded.
  // (`complete` is also true for one that failed, so that can't hold it up.)
  useEffect(() => {
    if (paused || pointedId || viewing || articles.length <= 1) return;
    let id: ReturnType<typeof setTimeout>;
    const advance = () => {
      if (nextImageRef.current && !nextImageRef.current.complete) {
        id = setTimeout(advance, CAROUSEL_RETRY_MS);
        return;
      }
      setPreviousIndex(safeIndex);
      setIndex(nextIndex);
    };
    id = setTimeout(advance, CAROUSEL_INTERVAL_MS);
    return () => clearTimeout(id);
  }, [safeIndex, nextIndex, paused, pointedId, viewing, articles.length]);

  if (articles.length === 0) return null;
  const article = articles[safeIndex];
  const title = getField(article, "title", lang);

  // The cover is cropped to fill the frame, so the picture opens whole in the
  // viewer; the date and headline over it still go to the article. Two
  // siblings rather than a link inside a button, which isn't valid HTML.
  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="group relative block h-full overflow-hidden"
    >
      <button
        type="button"
        onClick={() => setViewing(article)}
        aria-label={isArabic ? `عرض الصورة بالحجم الكامل: ${title}` : `View full image: ${title}`}
        className="absolute inset-0 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--brand-magenta)]"
      >
        {/* Only the cover showing, the one fading out and the one up next are
            on the page: the rest have no reason to download yet. */}
        {articles.map((item, i) => {
          const current = i === safeIndex;
          if (!current && !allCovers && i !== nextIndex && i !== previousIndex) return null;
          return (
            <img
              key={item.id}
              ref={(el) => {
                if (i === nextIndex) nextImageRef.current = el;
                if (i === pointedIndex) pointedImageRef.current = el;
              }}
              src={item.image}
              srcSet={item.imageSrcSet}
              sizes="(min-width: 1024px) 67vw, 100vw"
              alt={current ? title : ""}
              aria-hidden={!current}
              decoding="async"
              // The part of the picture the editor chose to show (see coverFrames):
              // wide and tall covers alike fill this frame by cropping.
              style={item.imageStyle.home}
              className={`absolute inset-0 h-full w-full object-cover transition-[opacity,scale] duration-[900ms] ease-out group-hover:scale-[1.03] motion-reduce:transition-none ${current ? "opacity-100" : "opacity-0"} ${HOME_COVER_CLASSES}`}
            />
          );
        })}
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
        />
        {/* Says the picture opens larger: it is cropped here. */}
        <span
          aria-hidden="true"
          className="absolute end-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white opacity-80 transition-opacity group-hover:opacity-100"
        >
          <Maximize2 className="h-4 w-4" />
        </span>
      </button>
      {/* Keyed, so the caption fades in along with its picture. */}
      <Link
        key={article.id}
        to="/media/news"
        search={{ id: article.id }}
        className="absolute inset-x-0 bottom-0 block animate-[fadeIn_0.9s_ease-out] motion-reduce:animate-none p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--brand-magenta)]"
        dir={isArabic ? "rtl" : "ltr"}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
          {getField(article, "date", lang)}
        </p>
        <h3 className="mt-1 font-serif text-base leading-snug text-white underline decoration-transparent underline-offset-4 transition-colors duration-500 hover:decoration-white md:text-lg">
          <FormattedText {...getFormatted(article, "title", lang)} />
        </h3>
      </Link>
      {viewing && (
        <ImageViewer
          src={viewing.image}
          srcSet={viewing.imageSrcSet}
          alt={getField(viewing, "title", lang)}
          onClose={closeViewer}
        />
      )}
    </div>
  );
}

/**
 * How the row is split between the photo carousel and the list of titles from
 * md: up. With all four titles they share it equally; with fewer, the list
 * needs less room and the pictures get more of it, so a short list doesn't sit
 * in a half-empty column beside a cramped picture. (No titles at all: the
 * carousel takes the whole row -- see below.) The admin's Position the Cover
 * Image previews use the same split (desktopRatio in ImageFramer.tsx).
 */
function newsColumns(headlines: number): string {
  if (headlines >= HEADLINE_COUNT) return "1fr 1fr";
  if (headlines === 3) return "3fr 2fr";
  return "2fr 1fr";
}

function LatestNewsAndAnnouncements() {
  const { isArabic } = useLanguage();

  const [pointedId, setPointedId] = useState<string | null>(null);
  const { data: payloadNews = [] } = useQuery(newsQuery);
  const { data: homepage } = useQuery(homepageQuery);

  // Each side shows what the editors picked for it in Site Settings ->
  // Homepage, in the order they put it in. A side with nothing picked shows
  // the newest entries instead: those with a cover image in the carousel, and
  // in the list the newest without one, padded with the rest so a short list
  // doesn't sit beside a full carousel looking broken.
  const pickedCarousel = populated(homepage?.homeNewsCarousel)
    .map(mapPayloadNews)
    .filter((a) => a.image);
  const pickedHeadlines = populated(homepage?.homeNewsHeadlines).map(mapPayloadNews);
  const articles = payloadNews.map(mapPayloadNews);
  const carouselArticles = (
    pickedCarousel.length > 0 ? pickedCarousel : articles.filter((a) => a.image)
  ).slice(0, CAROUSEL_COUNT);
  const headlineArticles = (
    pickedHeadlines.length > 0
      ? pickedHeadlines
      : [...articles.filter((a) => !a.image), ...articles.filter((a) => a.image)]
  ).slice(0, HEADLINE_COUNT);

  const hasHeadlines = headlineArticles.length > 0;
  const hasCarousel = carouselArticles.length > 0;
  if (!hasHeadlines && !hasCarousel) return null;

  // Split only once both sides actually have something to show -- otherwise
  // the row is a single full-width block, so an empty side never sits there
  // as wasted space.
  if (hasHeadlines && !hasCarousel) {
    return <HeadlineList articles={headlineArticles} />;
  }
  if (hasCarousel && !hasHeadlines) {
    return (
      <div className="h-72 overflow-hidden rounded-sm border border-border sm:h-96 md:h-full">
        <ImageCarousel articles={carouselArticles} />
      </div>
    );
  }

  // The image and the text list are meant to sit on fixed physical sides
  // per the client's request -- image on the right / text on the left in
  // Arabic, mirrored in English -- rather than following whichever side
  // "comes first" in the reading direction. A CSS grid under dir="rtl"
  // already mirrors column order on its own, so putting the image first in
  // source order here is what lands it on the right in Arabic (col 1 sits
  // on the physical right under RTL) and on the left in English (col 1 sits
  // on the physical left under LTR) -- both in one layout, no per-language
  // branch needed.
  // flex-col on mobile, not a grid-rows-2 stack: ImageCarousel's every
  // child is absolutely positioned, so it has no in-flow content to size a
  // row against. A CSS grid track (even an explicit 1fr one) sizing a
  // percentage-height child with no intrinsic content is exactly the kind
  // of case browsers disagree on -- Safari was letting the image ignore
  // its row and spill into the headline list below it.
  //
  // Below md the section is auto height (see NEWS_SECTION_HEIGHT), so there
  // is no fixed box to split 50/50 any more: the image wrapper gets its own
  // explicit height (a real one, so the carousel's h-full resolves against
  // it) and the list just flows beneath it at whatever height it needs.
  // md: switches to a grid (a single row, two columns) filling the section's
  // fixed height, where the wrappers vanish (contents) and every child's
  // h-full resolves against that row.
  return (
    <div
      className="flex flex-col gap-8 md:grid md:h-full md:min-h-0 md:gap-12"
      // Only takes effect from md:, where this is a grid; below it, a flex column ignores it.
      style={{ gridTemplateColumns: newsColumns(headlineArticles.length) }}
      dir={isArabic ? "rtl" : "ltr"}
    >
      <div className="h-72 shrink-0 sm:h-96 md:contents">
        <ImageCarousel articles={carouselArticles} pointedId={pointedId} />
      </div>
      <div className="md:contents">
        <HeadlineList articles={headlineArticles} onPoint={setPointedId} />
      </div>
    </div>
  );
}

// ── Compact editorial team row ────────────────────────────────────────────
function TeamSection() {
  const { t, tOptional, lang, isArabic } = useLanguage();
  const [selected, setSelected] = useState<Participant | null>(null);
  const eyebrow = tOptional("team.eyebrow");

  const { data: payloadParticipants = [] } = useQuery(participantsQuery);
  const { data: homepage } = useQuery(homepageQuery);

  // An editor's picks in Site Settings -> Homepage -> Meet the Participants
  // win when there are any; `populated()` drops a dangling reference (the
  // person was deleted, or is unpublished and this is an anonymous request)
  // rather than crashing on the bare id string Payload leaves in its place.
  // No picks yet (a fresh site, or every pick fell through) falls back to the
  // first three people in the Working Group, same as before this setting
  // existed.
  const featured = populated(homepage?.featuredParticipants).slice(0, 3);
  const members: Participant[] = (
    featured.length > 0 ? featured : payloadParticipants.slice(0, 3)
  ).map(mapPayloadParticipant);

  return (
    <>
      {/* At least a screen on phones (PHONE_SCREEN_MIN), with the content
          centred in it like the hero's. */}
      <section className={`flex flex-col justify-center ${PHONE_SCREEN_MIN}`}>
        {/* pt/pb split, not py-14: less air above the eyebrow specifically --
            the bottom side keeps roughly its old amount, tightened further
            by the button's own mt-6 below. */}
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-10 text-center">
          {eyebrow && (
            <div
              className={
                "uppercase tracking-[0.22em] text-[color:var(--brand-magenta)] font-semibold mb-2 " +
                (isArabic ? "text-[14px]" : "text-[12px]")
              }
            >
              {eyebrow}
            </div>
          )}
          <h2
            className={
              "font-serif text-2xl text-primary leading-tight mb-10 " +
              (isArabic ? "lg:text-[2.125rem]" : "lg:text-[2rem]")
            }
          >
            {t("team.title")}
          </h2>

          {/* grid-cols-3 at every width, not just sm: and up -- a member
              per row reads as a long vertical list on mobile, when three
              small cards side by side (shrunk below sm:) fit the same
              information in a fraction of the scroll. */}
          <div className="grid grid-cols-3 gap-5 sm:gap-10 lg:gap-14 max-w-3xl mx-auto">
            {members.map((person, idx) => (
              <button
                key={idx}
                onClick={() => setSelected(person)}
                className="group flex flex-col items-center text-center"
              >
                <div className="h-24 w-24 sm:h-40 sm:w-40 lg:h-48 lg:w-48 rounded-full overflow-hidden bg-secondary shadow-sm ring-1 ring-border group-hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.3)] transition-shadow duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)]">
                  {person.photo ? (
                    <img
                      src={person.photo}
                      srcSet={person.photoSrcSet}
                      sizes="192px"
                      alt={person.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center font-serif text-2xl sm:text-4xl text-muted-foreground">
                      {(lang === "ar" ? person.nameAr : person.name).charAt(0)}
                    </div>
                  )}
                </div>
                <div className="font-semibold text-xs sm:text-sm text-primary mt-2 sm:mt-4 group-hover:text-accent transition-colors">
                  {lang === "ar" ? person.nameAr : person.name}
                </div>
                <div className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
                  <FormattedText
                    rich={lang === "ar" ? person.titleRichAr : person.titleRich}
                    text={lang === "ar" ? person.titleAr : person.title}
                  />
                </div>
                <div className="hidden sm:block text-[11px] font-medium text-green-600 mt-1 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  {isArabic ? "اضغط لقراءة المزيد" : "Click to read more"}
                </div>
              </button>
            ))}
          </div>

          <Link
            to="/about/participants"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground border border-border px-5 py-2.5 rounded-full hover:bg-secondary transition-colors mt-6"
          >
            {t("team.btn")} <span aria-hidden>{isArabic ? "←" : "→"}</span>
          </Link>
        </div>
      </section>

      {selected && <ParticipantModal participant={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

// ── Publications showcase: a horizontally-scrollable teaser for /publications
const POSTER_COUNT = 10;

/** Same preview-source fallback PublicationsPage uses: a real image if the
 * upload is one, otherwise the auto-generated PDF page-1 thumbnail. */
function posterPreview(item: PayloadPublication): PayloadMedia | undefined {
  const imageIsPhoto = item.image?.mimeType?.startsWith("image/") ?? false;
  return imageIsPhoto ? item.image : (item.image?.thumbnail ?? item.file?.thumbnail);
}

/** How fast the row moves on its own, how gently it eases to a stop and back
 * up to speed (the time constant: about three of these to settle), and how
 * long it waits after someone scrolls it by hand before moving again. */
const DRIFT_PX_PER_SECOND = 36;
const DRIFT_EASE_MS = 320;
const DRIFT_RESUME_MS = 2500;

/** The length of one full set of cards, gap included: how far the row moves
 * before it looks exactly as it did at the start. */
function loopLength(el: HTMLElement, count: number): number {
  const first = el.children[0] as HTMLElement | undefined;
  const last = el.children[count - 1] as HTMLElement | undefined;
  if (!first || !last) return 0;
  const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
  return Math.abs(last.offsetLeft - first.offsetLeft) + last.offsetWidth + gap;
}

/**
 * Moves a horizontal scroller along by itself, endlessly: the row holds
 * several copies of its cards (the returned number, enough to fill the
 * screen), and steps back by exactly one set each time a whole set has gone
 * by, which can't be seen. Under the mouse, or with keyboard focus inside, it
 * eases to a stop, and eases back up to speed afterwards. Scrolling by hand
 * still works and wins; the row waits a moment before carrying on from there.
 * It only runs while on screen, and not at all for readers who ask their
 * system for reduced motion -- they get one copy and a still row.
 *
 * Browsers scroll by whole pixels, which at this speed shows as a stutter, so
 * the fraction left over goes to the cards as a translate (--drift).
 *
 * The row's scroll snapping is switched off while it runs -- snapping would
 * pull each small step straight back to the nearest card.
 */
function useEndlessDrift(
  ref: React.RefObject<HTMLDivElement | null>,
  count: number,
  rtl: boolean,
): number {
  const [copies, setCopies] = useState(1);

  useEffect(() => {
    const el = ref.current;
    if (count < 2 || !el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const area = el.parentElement ?? el;

    // In a dir="rtl" scroller the start is scrollLeft 0 and the rest of the
    // row is at negative values, so this works on the distance from the
    // start (pos) and turns it into a scrollLeft with the sign.
    const sign = rtl ? -1 : 1;
    let loop = 0;
    let pos = Math.abs(el.scrollLeft);
    let written = el.scrollLeft;
    let speed = 0;
    let holdUntil = 0;
    let last = 0;
    let visible = false;
    let hovered = false;
    let focused = false;
    let frame = 0;

    const measure = () => {
      loop = loopLength(el, count);
      if (loop > 0) setCopies(Math.max(2, Math.ceil(el.clientWidth / loop) + 1));
    };

    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const elapsed = last ? Math.min(now - last, 100) : 0;
      last = now;
      // Moved by something else since the last step (a swipe, a nudge
      // button): follow it, and let it finish before moving again.
      if (Math.abs(el.scrollLeft - written) > 2) {
        pos = Math.abs(el.scrollLeft);
        written = el.scrollLeft;
        speed = 0;
        holdUntil = Math.max(holdUntil, now + DRIFT_RESUME_MS / 2);
      }
      const still = hovered || focused || now < holdUntil;
      const target = still ? 0 : DRIFT_PX_PER_SECOND;
      speed += (target - speed) * (1 - Math.exp(-elapsed / DRIFT_EASE_MS));
      if (still && speed < 0.5) speed = 0;
      if (!visible || speed === 0 || loop === 0) return;
      pos += (speed * elapsed) / 1000;
      if (pos >= loop) pos -= loop;
      const whole = Math.floor(pos);
      el.scrollLeft = sign * whole;
      written = el.scrollLeft;
      el.style.setProperty("--drift", `${-sign * (pos - whole)}px`);
    };

    // A hand on the row stops it at once, so the two never pull against
    // each other.
    const hold = () => {
      speed = 0;
      holdUntil = performance.now() + DRIFT_RESUME_MS;
    };
    // Mouse only: a tap also reports an "enter", with no "leave" to follow.
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hovered = true;
    };
    const leave = () => (hovered = false);
    // Keyboard focus only: a clicked button keeps focus after the mouse goes.
    const focusIn = (e: FocusEvent) => {
      focused = (e.target as Element).matches(":focus-visible");
    };
    const focusOut = () => (focused = false);
    const onScreen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
      },
      { threshold: 0.1 },
    );
    const resized = new ResizeObserver(measure);

    measure();
    onScreen.observe(el);
    resized.observe(el);
    el.style.scrollSnapType = "none";
    area.addEventListener("pointerenter", enter);
    area.addEventListener("pointerleave", leave);
    area.addEventListener("focusin", focusIn);
    area.addEventListener("focusout", focusOut);
    const interactions = ["wheel", "touchstart", "touchmove", "pointerdown", "keydown"] as const;
    for (const type of interactions) area.addEventListener(type, hold, { passive: true });
    frame = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(frame);
      onScreen.disconnect();
      resized.disconnect();
      el.style.scrollSnapType = "";
      el.style.removeProperty("--drift");
      area.removeEventListener("pointerenter", enter);
      area.removeEventListener("pointerleave", leave);
      area.removeEventListener("focusin", focusIn);
      area.removeEventListener("focusout", focusOut);
      for (const type of interactions) area.removeEventListener(type, hold);
    };
  }, [ref, count, rtl]);

  return copies;
}

function PostersShowcase() {
  const { t, isArabic } = useLanguage();
  const scrollerRef = useRef<HTMLDivElement>(null);

  const { data: payloadPosters = [] } = useQuery(publicationsQuery("posters"));
  const { data: homepage } = useQuery(homepageQuery);

  // The publications picked in Site Settings -> Homepage, from any of the
  // publication collections, in the order picked; the newest posters if none
  // are. A video has no upload to preview, so it shows its YouTube still and
  // opens the video.
  const picked = (homepage?.homePublications ?? []).flatMap((pick) =>
    typeof pick.value === "object" ? [pick.value] : [],
  );
  const posters = (picked.length > 0 ? picked : payloadPosters)
    .map((item) => {
      const preview = posterPreview(item);
      return {
        id: item.id,
        title: item.title,
        titleAr: item.titleAr,
        image: preview ? mediaUrl(preview) : youtubeThumbnail(item.link),
        imageSrcSet: preview ? mediaSrcSet(preview) : undefined,
        fileUrl: mediaUrl(item.file) || item.link,
      };
    })
    .filter((p) => p.image)
    .slice(0, POSTER_COUNT);

  const copies = useEndlessDrift(scrollerRef, posters.length, isArabic);

  // Payload is the only source, same as everywhere else on this page -- no
  // posters published yet means no section, not a row of empty frames.
  if (posters.length === 0) return null;

  // Physical, not logical: "left" always nudges the viewport toward lower
  // scrollLeft values and "right" toward higher ones, regardless of
  // language. That's the correct thing to bind two fixed-position buttons
  // to either way, and it sidesteps the well-known cross-browser
  // inconsistency in what a *positive* scrollLeft means inside a
  // dir="rtl" container.
  const nudge = (pixels: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    // Near either end of the copies, step over by one whole set first (it
    // looks the same there) so the buttons never run out of row.
    if (copies > 1) {
      const loop = loopLength(el, posters.length);
      const forward = isArabic ? pixels < 0 : pixels > 0;
      const pos = Math.abs(el.scrollLeft);
      const max = el.scrollWidth - el.clientWidth;
      const from =
        forward && pos + Math.abs(pixels) > max
          ? pos - loop
          : !forward && pos < Math.abs(pixels)
            ? pos + loop
            : pos;
      if (from !== pos) el.scrollLeft = isArabic ? -from : from;
    }
    el.scrollBy({ left: pixels, behavior: "smooth" });
  };

  return (
    <>
      {/* The gap above the band stays opaque page background -- only the band
        itself is a window onto the pinned hero video (see Home). */}
      {/* Not on phones: there every section is its own full screen, and a
          gap between them would just be a white sliver on the way in. */}
      <div aria-hidden className="hidden bg-background sm:block sm:h-8 md:h-14" />
      {/* One screen, like the hero (see POSTERS_SECTION_HEIGHT). From sm:
        up the cards are sized to fill it; on a phone they keep their own
        short height and justify-center sits heading + row in the middle.

        No background of its own: the hero video stays pinned behind the
        page, so a transparent band shows it again as you scroll past. */}
      <section
        className={`flex w-full flex-col justify-center overflow-hidden py-6 sm:justify-start md:py-8 ${POSTERS_SECTION_HEIGHT}`}
      >
        {/* Heading stays in a readable centered column like every other
          section's text; the row below it deliberately breaks out of that
          same max-w-7xl column to run full-bleed, edge to edge like the
          hero video -- that contrast (boxed text, full-width media) is the
          same pattern News & Announcements uses right above it. */}
        <div className="mx-auto mb-4 flex w-full max-w-7xl shrink-0 flex-col items-center px-4 text-center sm:px-6 md:mb-6 lg:px-8">
          <h2 className="mb-4 font-serif text-2xl text-white md:text-3xl">{t("posters.title")}</h2>
          <Link
            to="/publications"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/40 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-white/10"
          >
            {t("posters.viewAll")} <span aria-hidden>{isArabic ? "←" : "→"}</span>
          </Link>
        </div>

        {/* min-h-0 is load-bearing, not decorative: without it, a flex child's
          default min-height:auto refuses to shrink below its own content's
          size -- and since the cards inside are sized off *this* box's
          height, that turns into a feedback loop where the row inflates to
          the posters' raw upload dimensions (hundreds of px taller than the
          section), and the section's own layout has nowhere to put that
          extra height except overflow above and below it. This exact bug is
          what a user report of "posters are huge, overriding above and
          below the grey background" traced back to. */}
        {/* h-[48svh] (a real height, not flex-1 capped by max-h) is load-
          bearing: max-height on a flex-grown item clamps the box you see,
          but browsers don't reliably treat that clamped size as *definite*
          for descendants resolving h-full against it -- the wrapper
          rendered at the capped height while everything inside it (the
          scroller, then each h-full aspect-[3/4] card) ignored it and
          sized off the section's full flex-1 space anyway, right back to
          a card wider than the phone screen. An explicit height has no
          such ambiguity. 48svh fills the one-screen section without a card
          getting as wide as the phone, so the next one still peeks in as a
          scroll hint. Only
          below sm: -- desktop already showed a sane size before this, via
          the flex-1/min-h-0 pairing restored there. */}
        <div className="relative w-full h-[48svh] sm:h-auto sm:min-h-0 sm:flex-1">
          <div
            ref={scrollerRef}
            className="scrollbar-none flex h-full snap-x snap-mandatory scroll-px-4 gap-6 overflow-x-auto px-4 pb-2 sm:scroll-px-6 sm:px-6 md:gap-8 lg:scroll-px-8 lg:px-8"
            dir={isArabic ? "rtl" : "ltr"}
          >
            {/* The copies after the first only make the loop endless: they are
                hidden from screen readers and skipped by the Tab key. */}
            {Array.from({ length: copies }, () => posters)
              .flat()
              .map((poster, index) => (
                <a
                  key={`${poster.id}-${Math.floor(index / posters.length)}`}
                  aria-hidden={index >= posters.length || undefined}
                  tabIndex={index >= posters.length ? -1 : undefined}
                  href={poster.fileUrl || poster.image}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block h-full aspect-[3/4] shrink-0 snap-start [translate:var(--drift,0)] will-change-[translate]"
                >
                  {/* The card itself grows on hover, not the picture inside it --
                  scaling the frame (not the img) means the image is never
                  zoomed/cropped tighter against its own rounded edge, it just
                  gets bigger as one piece along with the frame around it.

                  The 3:4 ratio lives on the <a> above, not on this div: a
                  flex item with a definite height and an aspect ratio gets its
                  width straight from that, whereas a shrink-to-fit <a> around
                  a child with a percentage height and its own ratio leaves the
                  width to the browser's intrinsic-size guess, which is not
                  something to rely on across mobile browsers.

                  bg-white/10 is the frame you see while the poster downloads.
                  The uploads are large (each thumbnail is a few hundred KB, ten
                  of them), so on a phone connection cards used to be invisible
                  -- transparent over the dark band -- until their image
                  arrived, which read as a row with one poster and then nothing. */}
                  <div className="h-full w-full overflow-hidden rounded-2xl bg-white/10 shadow-xl transition-transform duration-700 ease-[cubic-bezier(0.22,0.61,0.36,1)] group-hover:scale-105">
                    <img
                      src={poster.image}
                      srcSet={poster.imageSrcSet}
                      sizes="(min-width: 768px) 480px, 320px"
                      alt={isArabic ? (poster.titleAr ?? poster.title) : poster.title}
                      // All ten used to download at once (~4 MB of PNGs), so
                      // the first card -- the one you actually see -- shared
                      // the bandwidth with nine off-screen ones and arrived
                      // last-ish. Only the first few, the ones on screen when
                      // the band scrolls in, load up front; the rest wait
                      // until the row is scrolled toward them.
                      loading={index < 4 ? "eager" : "lazy"}
                      fetchPriority={index === 0 ? "high" : "auto"}
                      decoding="async"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </a>
              ))}
          </div>

          {/* Discoverability nudge for pointer users who might not notice
            the row scrolls -- touch/trackpad/shift+wheel already work
            without these. Inset (not offset outside the row) now that the
            row itself runs to the screen edge -- there's no longer any
            margin outside it to sit in. */}
          {posters.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => nudge(-320)}
                aria-label="Previous"
                className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-foreground shadow-lg transition-transform hover:scale-105 md:flex md:left-4"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => nudge(320)}
                aria-label="Next"
                className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-foreground shadow-lg transition-transform hover:scale-105 md:right-4 md:flex"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>
      </section>
    </>
  );
}

// ── Hero: full-viewport looping video with text overlay ───────────────────
/**
 * svh, not vh: on mobile, 100vh includes the space behind the browser's
 * address bar, so a 100vh section is taller than what's actually visible and
 * the page loads pre-scrolled. svh ("small viewport height") is pinned to
 * the visible area with the address bar showing -- the smallest it ever is
 * -- so the section never exceeds what's actually on screen.
 *
 * Not dvh: dvh tracks the address bar live, so it recalculates (and every
 * dvh-sized section resizes with it -- video included) as the bar
 * shows/hides mid-scroll on iOS/Android, which reads as the page jumping or
 * the hero video "zooming". svh is fixed for the session, so nothing moves
 * once it's laid out, at the one-time cost of a sliver of unused space below
 * the fold once the address bar auto-hides.
 *
 * The header is sticky, not overlaid on top of the hero, so it still takes
 * up its own space above it (60px / 80px / 101px, plus its 1px accent bar
 * and 1px border, at the same mobile/sm/lg breakpoints SiteHeader uses).
 * Subtracting that from the hero's height is what makes "header + hero"
 * land on exactly one screen instead of one screen plus a sliver -- without
 * it, every page load would open with the hero already cut off by a few
 * dozen pixels. Every other "one screen" section on this page (News,
 * Posters) shares this same FULL_SCREEN_SECTION height for exactly that
 * reason -- they'd otherwise end up taller than the hero by the header's
 * height, since only the hero sits directly under it.
 */
function HeroVideo() {
  const { t, tOptional, isArabic } = useLanguage();
  const eyebrow = tOptional("hero.eyebrow");
  const videoRef = useRef<HTMLVideoElement>(null);

  // The hero ships at two sizes: phones pull a 720p cut roughly a quarter the
  // size of the 1080p one, which on a phone-sized screen is indistinguishable
  // but is the difference between playing immediately and sitting on the
  // poster while it buffers. Both are capped at H.264 level 4.0/3.1 and sized
  // to standard 1920x1080 / 1280x720, so every hardware decoder accepts them
  // -- an odd frame size (2562x1440) isn't macroblock-aligned and drops some
  // devices into software decoding, which stalls at this frame rate.
  //
  // src is assigned here rather than as an attribute so the choice happens on
  // the client, where matchMedia exists: rendering a src server-side would
  // either hydrate-mismatch or start fetching the desktop cut on a phone
  // before this effect could switch it. The poster covers the gap.
  //
  // The explicit play() is belt-and-suspenders alongside the autoPlay
  // attribute: some mobile browsers (and some webviews) don't honor autoPlay
  // reliably even for a muted video, but do accept an explicit play() call
  // once the element has mounted. This can't do anything about iOS Low Power
  // Mode specifically -- that's an OS-level "no auto-playing video" policy
  // the page has no way to override, and the native play button it shows
  // instead is WebKit's own UI, not ours. The .catch is there because play()
  // rejects in exactly that case, and an unhandled rejection would otherwise
  // be noise in the console for every visitor who has it on.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.src = window.matchMedia("(max-width: 768px)").matches
      ? HERO_VIDEO_SMALL
      : HERO_VIDEO_LARGE;
    video.play().catch(() => {});
  }, []);

  // The video shows a second time through the transparent Posters band; the
  // hero text shouldn't come with it. Rather than switching off at some
  // scroll point (which on phones still landed late enough to be seen), the
  // text fades and drifts up continuously as you start scrolling, fully gone
  // by the time News covers 40% of the hero -- long before the Posters band
  // can come into view -- and fades back in the same way on the way up.
  // Written straight to the element's style once per frame, not through
  // React state, so it tracks the scroll without re-rendering the hero.
  const sectionRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const apply = () => {
      frame = 0;
      const height = sectionRef.current?.offsetHeight ?? 0;
      const text = textRef.current;
      if (!text || height === 0) return;
      const progress = Math.min(1, Math.max(0, window.scrollY / (height * 0.4)));
      text.style.opacity = String(1 - progress);
      text.style.transform = `translateY(${-progress * 40}px)`;
      text.style.visibility = progress >= 1 ? "hidden" : "";
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    // sticky + z-0: the hero stays pinned under the header while everything
    // after it (the z-10 wrapper in Home) scrolls up over it, so the video
    // is covered rather than scrolled away. It unpins on its own once <main>
    // ends, by which point the wrapper fully covers it.
    <section
      ref={sectionRef}
      className={`sticky z-0 w-full overflow-hidden bg-black ${STICK_BELOW_HEADER} ${FULL_SCREEN_SECTION}`}
    >
      {/* The ?v= on the poster is bumped whenever it is replaced: the filename
          stays the same, so without it browsers and the CDN keep serving the
          frame they already cached. The video's own ?v= lives on HERO_VIDEO_*
          above, since its src is assigned in the effect rather than here. */}
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        poster="/landing-poster.jpg?v=5"
        preload="auto"
        autoPlay
        muted
        loop
        playsInline
        disablePictureInPicture
        controlsList="nodownload noremoteplayback nofullscreen"
        aria-hidden="true"
      />
      <div
        ref={textRef}
        className="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center will-change-[opacity,transform]"
      >
        {/* Reveal is the same fade-up-on-appear wrapper used for Pillars and
            Team below -- here it's already in view on page load, so it
            simply fades the whole text block in as soon as the video mounts
            rather than waiting for a scroll. */}
        <Reveal className="flex flex-col items-center">
          {eyebrow && (
            <p
              className={
                "uppercase tracking-[0.22em] text-white/90 font-semibold mb-3 " +
                (isArabic ? "text-[14px] md:text-[15px]" : "text-[12px] md:text-[13px]")
              }
            >
              {eyebrow}
            </p>
          )}
          {/*
           * whitespace-pre-line so a line break typed into the Hero Title or
           * Hero Description in Site Settings is the line break shown here.
           * Both are textarea fields, so the newline was always stored -- it
           * was HTML that collapsed it into a space, which made pressing
           * Enter in the admin look like it did nothing.
           *
           * lg:whitespace-nowrap forces the title onto one line at desktop
           * widths, same as the previous hero did -- font metrics for the
           * Arabic serif fallback vary enough across systems that a
           * width-based fit can't be guaranteed, so the two languages get
           * separately-tuned sizes rather than one shared one.
           */}
          <h1
            className={
              "font-serif text-4xl md:text-5xl text-white tracking-tight leading-[1.1] whitespace-pre-line lg:whitespace-nowrap " +
              (isArabic ? "lg:text-[3.75rem]" : "lg:text-[3.6rem]")
            }
          >
            {t("hero.title")}
          </h1>
          <p className="mt-5 text-base md:text-lg text-white/85 leading-relaxed max-w-2xl whitespace-pre-line">
            {t("hero.desc")}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

// ── Home page ─────────────────────────────────────────────────────────────
function Home() {
  const { t, isArabic } = useLanguage();
  return (
    <PageLayout>
      <HeroVideo />

      {/* Shared backdrop for everything below the hero: soft cyan/magenta
          blobs staggered down the scroll length, so the color motif carries
          through the page. vh-based offsets rather than fixed pixels, since
          the sections below are variable height.

          relative z-10 is what makes this the layer that slides over the
          pinned hero video. The opaque bg-background lives on News and Team
          individually rather than on this wrapper, so the Posters band
          between them can stay transparent and let the video show through. */}
      <div className="relative z-10 overflow-hidden">
        <div
          className="absolute -top-16 -right-32 h-96 w-96 rounded-full opacity-25 blur-3xl pointer-events-none"
          style={{ background: "var(--brand-cyan)" }}
        />
        <div
          className="absolute top-16 -left-20 h-56 w-56 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "var(--brand-magenta)" }}
        />
        <div
          className="absolute top-[60vh] -left-24 h-64 w-64 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "var(--brand-magenta)" }}
        />
        <div
          className="absolute top-[130vh] -right-28 h-80 w-80 rounded-full opacity-10 blur-3xl pointer-events-none"
          style={{ background: "var(--brand-cyan)" }}
        />
        <div
          className="absolute top-[200vh] -left-28 h-72 w-72 rounded-full opacity-15 blur-3xl pointer-events-none"
          style={{ background: "var(--brand-magenta)" }}
        />

        {/* News & Announcements — from md: up, its own full-screen section
            right after the hero video, sized to match it exactly
            (NEWS_SECTION_HEIGHT, the same reduced height the hero uses, not
            a flat 100dvh -- see FULL_SCREEN_SECTION's own comment). There
            it's a hard cap: overflow-hidden is the backstop in case a real
            editor-typed headline is ever long enough to want more room than
            that -- it loses a sliver of padding on the very last row rather
            than pushing the section, and everything after it, past one
            screen. Below md it is content height instead -- see
            NEWS_SECTION_HEIGHT for why. */}
        <section
          className={`flex w-full flex-col overflow-hidden bg-background bg-gradient-to-b from-secondary/5 to-transparent ${NEWS_SECTION_HEIGHT}`}
        >
          {/* Heading in a readable centered column, same as the site's other
              section headers; the row below breaks out of that column to
              run full-bleed like the hero video and the Posters row below
              it -- see this section's own py-6 wrapper for why. */}
          <div className="mx-auto mb-4 flex w-full max-w-7xl shrink-0 items-center justify-between px-4 pt-6 sm:px-6 md:mb-6 md:pt-8 lg:px-8">
            <div className="flex items-center gap-3">
              <div className="h-5 w-1.5 rounded-full" style={{ background: "var(--brand-cyan)" }} />
              <h2
                className={
                  "font-serif text-2xl text-primary " +
                  (isArabic ? "lg:text-[2rem]" : "lg:text-[1.9rem]")
                }
              >
                {t("news.title")}
              </h2>
            </div>
            <Link
              to="/media/news"
              className="text-xs font-medium text-muted-foreground hover:text-accent transition-colors tracking-wide"
            >
              {t("news.viewAll")}
            </Link>
          </div>
          {/* min-h-0 is load-bearing here too -- see the identical comment
              on the Posters section below. Without it, this flex child
              refuses to shrink below the image carousel's own content
              size, which is what let the whole row (and the section around
              it) balloon well past one screen. */}
          <div className="w-full px-4 pb-6 sm:px-6 md:min-h-0 md:flex-1 md:pb-8 lg:px-8">
            <LatestNewsAndAnnouncements />
          </div>
        </section>

        {/* Posters */}
        <PostersShowcase />

        {/* Meet the Team -- the background sits outside Reveal so it's
            opaque from the start, not fading in over the video. */}
        <div className="bg-background">
          <Reveal>
            <TeamSection />
          </Reveal>
        </div>
      </div>
    </PageLayout>
  );
}

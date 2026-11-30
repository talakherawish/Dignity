import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Maximize2, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { PageLayout, PageHero } from "@/components/PageLayout";
import { TranslationNotice } from "@/components/TranslationNotice";
import { useLanguage } from "@/contexts/LanguageContext";
import { FormattedText } from "@/components/RichText";
import { getField, getBody, getFormatted, mapPayloadNews, type Article } from "@/data/articles";
import { SECTION_COLORS } from "@/lib/sectionColors";
import { newsQuery } from "@/lib/queries";

type NewsSearch = { id?: string };

export const Route = createFileRoute("/media/news")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(newsQuery);
  },
  validateSearch: (search: Record<string, unknown>): NewsSearch => ({
    id: typeof search.id === "string" ? search.id : undefined,
  }),
  component: NewsPage,
});

/**
 * The news archive, as an index rather than a stack of full-bleed cards.
 *
 * Each entry used to carry a banner image and its whole excerpt, so a single
 * story ran past the height of the screen and the page could only ever show
 * one thing at a time -- no sense of how much there was or what order it came
 * in. A row is now a date, a headline and a line of the excerpt; the picture
 * and the full text appear when the row is opened, which is where they are
 * actually being read.
 */

/** Capped in viewport units: a picture taller than the window cannot be seen. */
const ARTICLE_IMAGE = "max-h-[60vh] w-full object-cover aspect-[21/9]";

/**
 * The banner above crops every picture to 21:9, which cuts the top and bottom
 * off anything taller -- a poster, a portrait, a flyer with text on it.
 * Clicking it opens the whole picture, uncropped and as large as the window
 * allows. Portalled to <body> so no overflow-hidden or transformed ancestor
 * clips the fixed overlay.
 */
function ImageViewer({
  src,
  srcSet,
  alt,
  onClose,
}: {
  src: string;
  srcSet?: string;
  alt: string;
  onClose: () => void;
}) {
  const { isArabic } = useLanguage();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    // The page behind the viewer shouldn't scroll under it.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={alt || (isArabic ? "عرض الصورة" : "Image viewer")}
    >
      <button
        type="button"
        onClick={onClose}
        autoFocus
        aria-label={isArabic ? "إغلاق" : "Close"}
        className="absolute end-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>
      {/* Clicking the picture itself shouldn't dismiss -- only the backdrop. */}
      <img
        src={src}
        srcSet={srcSet}
        sizes="100vw"
        alt={alt}
        onClick={(event) => event.stopPropagation()}
        className="max-h-full max-w-full object-contain"
      />
    </div>,
    document.body,
  );
}

function ArticleRow({
  article,
  open,
  onToggle,
}: {
  article: Article;
  open: boolean;
  onToggle: () => void;
}) {
  const { t, lang, isArabic } = useLanguage();
  const paragraphs = getBody(article, lang);
  // Written up in the other language only. The row still opens, to say so.
  const untranslated =
    paragraphs.length === 0 && getBody(article, isArabic ? "en" : "ar").length > 0;
  const panelId = `news-panel-${article.id}`;
  const titleId = `news-title-${article.id}`;
  const excerpt = getField(article, "excerpt", lang);
  const [viewing, setViewing] = useState(false);
  const imageAlt = getField(article, "title", lang);

  return (
    <li id={`news-article-${article.id}`} className="scroll-mt-24 border-b border-border">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="group w-full cursor-pointer py-6 text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-magenta)] focus-visible:ring-offset-2"
      >
        <p
          className={
            "font-semibold uppercase tracking-[0.2em] text-[color:var(--brand-magenta)] " +
            (isArabic ? "text-[12px]" : "text-[10px]")
          }
        >
          {getField(article, "date", lang)}
        </p>
        <h2
          id={titleId}
          className="mt-2 font-serif text-lg leading-snug text-primary transition-colors duration-300 group-hover:text-[color:var(--brand-magenta)] md:text-xl"
        >
          <FormattedText {...getFormatted(article, "title", lang)} />
        </h2>
        {excerpt && (
          <p className="mt-1.5 line-clamp-1 text-sm leading-relaxed text-muted-foreground">
            <FormattedText {...getFormatted(article, "excerpt", lang)} />
          </p>
        )}
        <span
          className={
            "mt-3 inline-block uppercase tracking-[0.2em] transition-colors duration-300 " +
            (isArabic ? "text-[12px]" : "text-[10px]") +
            " " +
            (open
              ? "text-[color:var(--brand-magenta)]"
              : "text-muted-foreground group-hover:text-[color:var(--brand-magenta)]")
          }
        >
          {open ? t("news.collapse") : t("news.readMore")}
        </span>
      </button>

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
          <div className="pb-9">
            {article.image && (
              <button
                type="button"
                onClick={() => setViewing(true)}
                aria-label={isArabic ? "عرض الصورة بالحجم الكامل" : "View full image"}
                className="group/image relative mb-6 block w-full cursor-zoom-in overflow-hidden rounded-sm border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-magenta)] focus-visible:ring-offset-2"
              >
                <img
                  src={article.image}
                  srcSet={article.imageSrcSet}
                  sizes="(min-width: 768px) 720px, 100vw"
                  alt={imageAlt}
                  loading="lazy"
                  className={ARTICLE_IMAGE}
                />
                {/* Says the picture opens larger: it is cropped here. */}
                <span className="absolute bottom-3 end-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white opacity-80 transition-opacity group-hover/image:opacity-100">
                  <Maximize2 className="h-4 w-4" />
                </span>
              </button>
            )}
            {viewing && article.image && (
              <ImageViewer
                src={article.image}
                srcSet={article.imageSrcSet}
                alt={imageAlt}
                onClose={() => setViewing(false)}
              />
            )}
            {excerpt && (
              <p className="mb-4 font-serif text-[15px] leading-relaxed text-foreground/80 md:text-base">
                {excerpt}
              </p>
            )}
            <div className="max-w-3xl space-y-4">
              {untranslated ? (
                <TranslationNotice />
              ) : (
                paragraphs.map((para, index) => (
                  <p key={index} className="text-sm leading-loose text-foreground/85">
                    {para}
                  </p>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </li>
  );
}

function NewsSkeleton() {
  return (
    <ul className="border-t border-border">
      {[1, 2, 3, 4, 5].map((n) => (
        <li key={n} className="space-y-2 border-b border-border py-6">
          <div className="h-2.5 w-24 animate-pulse rounded-sm bg-secondary/40" />
          <div className="h-5 w-3/4 animate-pulse rounded-sm bg-secondary/50" />
          <div className="h-3 w-1/2 animate-pulse rounded-sm bg-secondary/40" />
        </li>
      ))}
    </ul>
  );
}

function NewsPage() {
  const { t, isArabic } = useLanguage();
  const { id: linkedId } = Route.useSearch();
  const [openIds, setOpenIds] = useState<Set<string>>(() => new Set(linkedId ? [linkedId] : []));

  const { data: payloadNews = [], isLoading } = useQuery(newsQuery);
  const articles = payloadNews.map(mapPayloadNews);

  // The linked article only exists once the feed has loaded, so the jump has
  // to wait for that render rather than firing once on mount.
  useEffect(() => {
    if (!linkedId || isLoading) return;
    document.getElementById(`news-article-${linkedId}`)?.scrollIntoView({ block: "start" });
  }, [linkedId, isLoading]);

  return (
    <PageLayout>
      <PageHero eyebrow={t("about")} eyebrowColor={SECTION_COLORS.about} title={t("media.news")} />
      <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 md:py-12 lg:px-8">
        {isLoading ? (
          <NewsSkeleton />
        ) : articles.length === 0 ? (
          <p className="border-t border-border py-16 text-center text-sm text-muted-foreground">
            {isArabic ? "لا توجد أخبار منشورة حالياً." : "No news published yet."}
          </p>
        ) : (
          <ul className="border-t border-border" dir={isArabic ? "rtl" : "ltr"}>
            {articles.map((article) => (
              <ArticleRow
                key={article.id}
                article={article}
                open={openIds.has(article.id)}
                onToggle={() =>
                  setOpenIds((current) => {
                    const next = new Set(current);
                    if (next.has(article.id)) {
                      next.delete(article.id);
                    } else {
                      next.add(article.id);
                    }
                    return next;
                  })
                }
              />
            ))}
          </ul>
        )}
      </section>
    </PageLayout>
  );
}

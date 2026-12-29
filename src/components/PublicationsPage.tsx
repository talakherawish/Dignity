import { useQuery } from "@tanstack/react-query";
import { BookFeature } from "@/components/BookFeature";
import { BrochureGrid } from "@/components/BrochureGrid";
import { PageLayout, PageHero } from "@/components/PageLayout";
import { PosterGallery, PosterGallerySkeleton } from "@/components/PosterGallery";
import {
  PublicationCard,
  PublicationCardGrid,
  PUBLICATION_COLUMNS,
  PUBLICATION_LAYOUT,
  type PublicationCardAuthor,
  type PublicationLayout,
} from "@/components/PublicationCard";
import { ThesesByYear } from "@/components/ThesesByYear";
import { useLanguage, type TranslationKey } from "@/contexts/LanguageContext";
import {
  mediaSrcSet,
  mediaUrl,
  populated,
  youtubeThumbnail,
  type PayloadParticipant,
  type PayloadResearchActivity,
  type PublicationCollection,
  type PayloadPublication,
  isYoutubeLink,
  bookPage,
} from "@/lib/payload";
import { SECTION_COLORS } from "@/lib/sectionColors";
import { publicationsQuery } from "@/lib/queries";
import { isLandscapeSize, landscapeFirst } from "@/lib/ordering";

/** Just enough of a research line to head a group and sort it -- see groupByResearchLine. */
type ResearchLineRef = { id: string; title: string; titleAr?: string };

/** Normalized shape both Payload docs and hardcoded fallback items get mapped into. */
export type DisplayPublication = {
  id: string;
  title: string;
  titleAr?: string;
  titleRich?: unknown;
  titleRichAr?: unknown;
  author?: string;
  authorAr?: string;
  authorParticipants?: PublicationCardAuthor[];
  date: string;
  fileUrl: string;
  fileMimeType?: string;
  fileName?: string;
  fileNameAr?: string;
  otherFormats?: PayloadPublication["otherFormats"];
  pageSlug?: string;
  fileUrlAr: string;
  fileMimeTypeAr?: string;
  fileSize?: number;
  fileSizeAr?: number;
  previewUrl: string;
  previewSrcSet?: string;
  previewWidth?: number;
  previewHeight?: number;
  previewUrlAr?: string;
  previewSrcSetAr?: string;
  previewWidthAr?: number;
  previewHeightAr?: number;
  /** External destination (YouTube) for items that aren't uploads. */
  linkUrl: string;
  linkUrlAr: string;
  researchLines: ResearchLineRef[];
};

/** One research-line section of the page: its items, latest first (the order they arrive in). */
type ResearchLineGroup = {
  key: string;
  title: string;
  titleAr?: string;
  items: DisplayPublication[];
};

/**
 * Every item that carries a research line appears once per line it's tagged
 * with -- the field is a multi-select, and a line's own page already treats
 * an item as belonging to every line it lists, so a publication co-tagged
 * under two lines showing up in both sections here is consistent with that,
 * not a duplicate bug. Anything tagged with none goes in a trailing "Other"
 * group instead of silently vanishing from the page.
 *
 * Groups sort alphabetically by name (locale-aware, so Arabic titles sort
 * correctly in the Arabic UI); "Other" always sorts last regardless of its
 * label. Within a group, PublicationsGrid puts landscape items first, then
 * portrait, newest first in each -- see landscapeFirst.
 */
function groupByResearchLine(items: DisplayPublication[], isArabic: boolean): ResearchLineGroup[] {
  const groups = new Map<string, ResearchLineGroup>();
  const other: DisplayPublication[] = [];

  for (const item of items) {
    if (item.researchLines.length === 0) {
      other.push(item);
      continue;
    }
    for (const line of item.researchLines) {
      const group = groups.get(line.id);
      if (group) {
        group.items.push(item);
      } else {
        groups.set(line.id, {
          key: line.id,
          title: line.title,
          titleAr: line.titleAr,
          items: [item],
        });
      }
    }
  }

  const sorted = [...groups.values()].sort((a, b) => {
    const nameOf = (g: ResearchLineGroup) => (isArabic ? (g.titleAr ?? g.title) : g.title);
    return nameOf(a).localeCompare(nameOf(b), isArabic ? "ar" : "en");
  });

  if (other.length > 0) {
    sorted.push({
      key: "other",
      title: "Other",
      titleAr: "أخرى",
      items: other,
    });
  }

  return sorted;
}

function fromPayload(item: PayloadPublication): DisplayPublication {
  const imageIsPhoto = item.image?.mimeType?.startsWith("image/") ?? false;
  // Prefer a manually-set cover image if one exists; otherwise fall back to
  // the auto-generated PDF page-1 thumbnail attached to whichever media doc
  // (cover image or the file itself) has one, and finally — for link-only
  // items such as videos, which have no file to rasterise — the poster frame
  // published alongside the video itself. Its own dimensions travel with it,
  // when known, so the card can show it at its own proportions rather than
  // cropping it into a fixed box.
  const previewSource = imageIsPhoto ? item.image : (item.image?.thumbnail ?? item.file?.thumbnail);
  const previewUrl = previewSource ? mediaUrl(previewSource) : youtubeThumbnail(item.link);
  // Same cover image in both languages; only the PDF's own thumbnail differs.
  const previewSourceAr = imageIsPhoto
    ? item.image
    : (item.image?.thumbnail ?? item.fileAr?.thumbnail ?? item.file?.thumbnail);
  return {
    linkUrl: item.link ?? "",
    linkUrlAr: item.linkAr ?? "",
    id: item.id,
    title: item.title,
    titleAr: item.titleAr,
    titleRich: item.titleRich,
    titleRichAr: item.titleRichAr,
    author: item.author,
    authorAr: item.authorAr,
    authorParticipants: populated<PayloadParticipant>(item.authorParticipants).map((p) => ({
      id: p.id,
      name: p.name,
      nameAr: p.nameAr,
    })),
    date: item.date,
    fileUrl: mediaUrl(item.file),
    fileMimeType: item.file?.mimeType,
    fileName: item.file?.filename,
    fileNameAr: item.fileAr?.filename,
    otherFormats: item.otherFormats,
    pageSlug: bookPage(item),
    fileUrlAr: mediaUrl(item.fileAr),
    fileMimeTypeAr: item.fileAr?.mimeType,
    fileSize: item.file?.filesize,
    fileSizeAr: item.fileAr?.filesize,
    previewUrl,
    previewSrcSet: mediaSrcSet(previewSource),
    previewWidth: previewSource?.width,
    previewHeight: previewSource?.height,
    previewUrlAr: previewSourceAr ? mediaUrl(previewSourceAr) : undefined,
    previewSrcSetAr: mediaSrcSet(previewSourceAr),
    previewWidthAr: previewSourceAr?.width,
    previewHeightAr: previewSourceAr?.height,
    researchLines: populated<PayloadResearchActivity>(item.researchLines).map((r) => ({
      id: r.id,
      title: r.title,
      titleAr: r.titleAr,
    })),
  };
}

/** A video with no image of its own shows its YouTube still, which is 16:9. */
const isLandscapeItem = (item: DisplayPublication) =>
  item.previewWidth && item.previewHeight
    ? isLandscapeSize(item.previewWidth, item.previewHeight)
    : isYoutubeLink(item.linkUrl);

function PublicationsGrid({
  items,
  layout,
}: {
  items: DisplayPublication[];
  layout: PublicationLayout;
}) {
  // Side cards all share one shape, so there only the videos go first.
  const goesFirst =
    layout === "side" || layout === "entry"
      ? (item: DisplayPublication) => isYoutubeLink(item.linkUrl)
      : isLandscapeItem;
  return (
    <PublicationCardGrid layout={layout}>
      {landscapeFirst(items, goesFirst, (item) => item.date).map((item) => (
        <PublicationCard
          key={item.id}
          layout={layout}
          // Its research line is already the heading above an `entry`.
          researchLines={layout === "entry" ? undefined : item.researchLines}
          title={item.title}
          titleAr={item.titleAr}
          titleRich={item.titleRich}
          titleRichAr={item.titleRichAr}
          author={item.author}
          authorAr={item.authorAr}
          authorParticipants={item.authorParticipants}
          date={item.date}
          previewUrl={item.previewUrl}
          previewSrcSet={item.previewSrcSet}
          previewWidth={item.previewWidth}
          previewHeight={item.previewHeight}
          previewUrlAr={item.previewUrlAr}
          previewSrcSetAr={item.previewSrcSetAr}
          previewWidthAr={item.previewWidthAr}
          previewHeightAr={item.previewHeightAr}
          fileUrl={item.fileUrl}
          fileMimeType={item.fileMimeType}
          fileName={item.fileName}
          fileNameAr={item.fileNameAr}
          otherFormats={item.otherFormats}
          pageSlug={item.pageSlug}
          fileUrlAr={item.fileUrlAr}
          fileMimeTypeAr={item.fileMimeTypeAr}
          fileSize={item.fileSize}
          fileSizeAr={item.fileSizeAr}
          linkUrl={item.linkUrl}
          linkUrlAr={item.linkUrlAr}
        />
      ))}
    </PublicationCardGrid>
  );
}

export function PublicationsPage({
  type,
  titleKey,
  breadcrumb,
}: {
  type: PublicationCollection;
  titleKey: TranslationKey;
  breadcrumb?: string;
}) {
  const { t, isArabic } = useLanguage();
  const { data: payloadItems = [], isLoading } = useQuery(publicationsQuery(type));

  // Payload is the only source. A type with nothing published shows the empty
  // state below rather than a hardcoded stand-in nobody can edit.
  const items: DisplayPublication[] = payloadItems.map(fromPayload);
  const layout = PUBLICATION_LAYOUT[type];
  // Videos, papers, reports and brochures are split by research line. On the other pages a heading
  // per line, often over a single item, was most of the page's length; a side
  // card names its lines itself.
  const grouped = layout === "card" || layout === "entry" || type === "brochures";
  const groups = grouped ? groupByResearchLine(items, isArabic) : [];

  return (
    <PageLayout>
      <PageHero
        eyebrow={breadcrumb || t("publications")}
        eyebrowColor={SECTION_COLORS.publications}
        title={t(titleKey)}
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {isLoading && type === "posters" ? (
          <PosterGallerySkeleton />
        ) : isLoading ? (
          <div className={PUBLICATION_COLUMNS[layout]}>
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={
                  "border border-border rounded-sm bg-secondary/30 animate-pulse " +
                  { side: "h-44", entry: "h-52", cover: "aspect-[1/1.3]", card: "h-96" }[layout]
                }
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-12 text-center">
            {t("publications.empty")}
          </p>
        ) : type === "books" ? (
          <div className="space-y-16">
            {payloadItems.map((book) => (
              <BookFeature key={book.id} book={book} />
            ))}
          </div>
        ) : type === "theses" ? (
          <ThesesByYear theses={items} />
        ) : type === "posters" ? (
          <PosterGallery posters={items} />
        ) : !grouped ? (
          <PublicationsGrid items={items} layout={layout} />
        ) : (
          <div className="space-y-12">
            {groups.map((group) => (
              <div key={group.key}>
                <h2
                  className={
                    "font-serif text-2xl text-primary mb-5 " +
                    (layout === "card" ? "pb-3 border-b border-border/60" : "text-start")
                  }
                >
                  {isArabic ? (group.titleAr ?? group.title) : group.title}
                </h2>
                {type === "brochures" ? (
                  <BrochureGrid items={group.items} />
                ) : (
                  <PublicationsGrid items={group.items} layout={layout} />
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </PageLayout>
  );
}

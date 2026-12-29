import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { ForumGrid } from "@/components/ForumGrid";
import { OutputSection, PublicationGrid } from "@/components/OutputSection";
import { PageIntro } from "@/components/PageIntro";
import { PageLayout, PageHero } from "@/components/PageLayout";
import { PhotoGallery } from "@/components/PhotoGallery";
import { toGalleryPhoto } from "@/lib/gallery";
import {
  PUBLICATION_LAYOUT,
  PublicationCard,
  PublicationCardGrid,
} from "@/components/PublicationCard";
import { WorkingGroupList } from "@/components/WorkingGroupList";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  hasProse,
  mediaSrcSet,
  mediaUrl,
  populated,
  type PayloadActivity,
  type PayloadResearchActivity,
  type PayloadClipping,
  type PayloadParticipant,
  type PayloadPhoto,
  type PayloadPublication,
  type PublicationCollection,
  formatted,
  tagged,
} from "@/lib/payload";
import { SECTION_COLORS } from "@/lib/sectionColors";
import { researchBySlugQuery } from "@/lib/queries";
import { FormattedText } from "@/components/RichText";
import { isLandscapeSize, landscapeFirst } from "@/lib/ordering";

export const Route = createFileRoute("/projects/research/$slug")({
  loader: async ({ context, params }) => {
    await context.queryClient.ensureQueryData(researchBySlugQuery(params.slug));
  },
  component: ResearchDetailPage,
});

function ResearchDetailPage() {
  const { slug } = Route.useParams();
  const { lang, isArabic } = useLanguage();

  const { data: item, isLoading } = useQuery(researchBySlugQuery(slug));

  const backLink = (
    <Link
      to="/projects/research"
      className={
        "inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-accent transition-colors" +
        (isArabic ? " flex-row-reverse" : "")
      }
    >
      <ArrowLeft className={"h-3.5 w-3.5" + (isArabic ? " rotate-180" : "")} />
      {isArabic ? "كل الأبحاث" : "All research"}
    </Link>
  );

  if (isLoading) {
    return (
      <PageLayout>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="h-8 w-2/3 bg-secondary/40 rounded animate-pulse" />
          <div className="h-4 w-full bg-secondary/30 rounded animate-pulse mt-6" />
          <div className="h-4 w-5/6 bg-secondary/30 rounded animate-pulse mt-3" />
        </div>
      </PageLayout>
    );
  }

  if (!item) {
    return (
      <PageLayout>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
          <p className="text-muted-foreground text-sm mb-6">
            {isArabic ? "لم يتم العثور على هذا البحث." : "That research area could not be found."}
          </p>
          {backLink}
        </div>
      </PageLayout>
    );
  }

  const research: PayloadResearchActivity = item;
  const titleFormatted = formatted(research, "title", lang === "ar");
  const title = titleFormatted.text;
  const image = mediaUrl(research.image);
  // The visitor's own language only, so an area written up in one language
  // is announced as untranslated rather than silently served in the other.
  const body = lang === "ar" ? research.contentAr : research.content;
  const untranslated =
    !hasProse(body) && hasProse(lang === "ar" ? research.content : research.contentAr);

  // Outputs come from this entry's own selections in the admin — the
  // `related*` relationship fields — so the page shows what an editor attached
  // to this research area and nothing else. It previously fetched each
  // publication collection whole, which meant every research page listed every
  // publication on the site: deleting a report from this entry changed nothing
  // on screen, because the entry was never what the page was reading.
  const clippings = populated<PayloadClipping>(research.relatedClippings);
  const photos = populated<PayloadPhoto>(research.relatedPhotos);
  const forums = populated<PayloadActivity>(research.relatedForums);
  // Picked in the admin's Working Group section; unpublished people come back as
  // bare ids and drop out here.
  const team = populated<PayloadParticipant>(research.team);

  // The seven publication collections, in the order they appear under Outputs.
  // Theses, audiovisual and posters are listed without a download control.
  const publicationSections: {
    key: PublicationCollection;
    label: string;
    items: PayloadPublication[];
    showDownload?: boolean;
  }[] = [
    {
      key: "books",
      label: isArabic ? "الكتب" : "Books",
      items: tagged(populated<PayloadPublication>(research.relatedBooks), "books"),
      showDownload: true,
    },
    {
      key: "papers",
      label: isArabic ? "الأوراق البحثية" : "Papers",
      items: populated<PayloadPublication>(research.relatedPapers),
      showDownload: true,
    },
    {
      key: "reports",
      label: isArabic ? "التقارير" : "Reports",
      items: populated<PayloadPublication>(research.relatedReports),
      showDownload: true,
    },
    {
      key: "brochures",
      label: isArabic ? "الكتيبات" : "Brochures",
      items: populated<PayloadPublication>(research.relatedBrochures),
      showDownload: true,
    },
    {
      key: "theses",
      label: isArabic ? "الرسائل العلمية" : "Theses",
      items: populated<PayloadPublication>(research.relatedTheses),
    },
    {
      key: "audiovisual",
      label: isArabic ? "محتوى مرئي" : "Audiovisual",
      items: populated<PayloadPublication>(research.relatedAudiovisual),
    },
    {
      key: "posters",
      label: isArabic ? "معلّقات" : "Posters",
      items: populated<PayloadPublication>(research.relatedPosters),
    },
  ];

  const hasOutputs =
    publicationSections.some((s) => s.items.length > 0) ||
    clippings.length > 0 ||
    photos.length > 0 ||
    forums.length > 0 ||
    team.length > 0;

  return (
    <PageLayout>
      <PageHero
        eyebrow={isArabic ? "نشاطات — المشاريع البحثية" : "Activities — Research Projects"}
        eyebrowColor={SECTION_COLORS.activities}
        title={<FormattedText {...titleFormatted} />}
      />

      <article
        className={"max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-12" + (isArabic ? " text-right" : "")}
      >
        <PageIntro
          title={title}
          image={image}
          imageSrcSet={mediaSrcSet(research.image)}
          body={body}
          untranslated={untranslated}
        />

        {hasOutputs && (
          <section className="mt-16">
            <h2 className="font-serif text-4xl md:text-5xl text-primary mb-4">
              {isArabic ? "المخرجات" : "Outputs"}
            </h2>

            <div className="border-t border-border/60">
              {publicationSections.map(
                (section) =>
                  section.items.length > 0 && (
                    <OutputSection
                      key={section.key}
                      title={section.label}
                      count={section.items.length}
                    >
                      <PublicationGrid
                        items={section.items}
                        showDownload={section.showDownload}
                        layout={PUBLICATION_LAYOUT[section.key]}
                      />
                    </OutputSection>
                  ),
              )}

              {clippings.length > 0 && (
                <OutputSection
                  title={isArabic ? "قصاصات صحفية" : "Press Clippings"}
                  count={clippings.length}
                >
                  <PublicationCardGrid>
                    {landscapeFirst(
                      clippings,
                      (c) => {
                        const isImage = c.image?.mimeType?.startsWith("image/") ?? false;
                        const preview = isImage ? c.image : c.image?.thumbnail;
                        return isLandscapeSize(preview?.width, preview?.height);
                      },
                      (c) => c.date,
                    ).map((c: PayloadClipping) => {
                      const url = mediaUrl(c.image);
                      const isImage = c.image?.mimeType?.startsWith("image/") ?? false;
                      const previewSource = isImage ? c.image : c.image?.thumbnail;
                      return (
                        <PublicationCard
                          key={c.id}
                          as="h4"
                          title={c.title || (isArabic ? "قصاصة صحفية" : "Press clipping")}
                          titleAr={c.titleAr}
                          titleRich={c.titleRich}
                          titleRichAr={c.titleRichAr}
                          date={c.date}
                          previewUrl={mediaUrl(previewSource)}
                          previewSrcSet={mediaSrcSet(previewSource)}
                          previewWidth={previewSource?.width}
                          previewHeight={previewSource?.height}
                          preview={url ? "clipping" : "none"}
                        />
                      );
                    })}
                  </PublicationCardGrid>
                </OutputSection>
              )}

              {photos.length > 0 && (
                <OutputSection title={isArabic ? "صور" : "Photos"} count={photos.length}>
                  <PhotoGallery
                    photos={photos
                      .map((p) => toGalleryPhoto(p, lang === "ar" ? "ar" : "en"))
                      .filter((photo) => photo.url)}
                  />
                </OutputSection>
              )}

              {forums.length > 0 && (
                <OutputSection title={isArabic ? "المنتديات" : "Forums"} count={forums.length}>
                  <ForumGrid items={forums} />
                </OutputSection>
              )}

              {team.length > 0 && (
                <OutputSection
                  title={isArabic ? "مجموعة العمل" : "Working Group"}
                  count={team.length}
                >
                  <WorkingGroupList people={team} />
                </OutputSection>
              )}
            </div>
          </section>
        )}
      </article>
    </PageLayout>
  );
}

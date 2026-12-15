import { useQuery } from "@tanstack/react-query";
import { ForumGrid } from "./ForumGrid";
import { ForumsLedger } from "./ForumsLedger";
import { OutputSection, PublicationGrid } from "./OutputSection";
import { WorkingGroupList } from "./WorkingGroupList";
import { PageIntro } from "./PageIntro";
import { BackdropHero, PageLayout, PageHero } from "./PageLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  hasProse,
  mediaSrcSet,
  mediaUrl,
  populated,
  type ActivityLine,
  type PayloadActivity,
  type PayloadMedia,
  type PayloadParticipant,
  type PayloadPublication,
  formatted,
  tagged,
} from "@/lib/payload";
import { activityLineQuery } from "@/lib/queries";
import { FormattedText } from "@/components/RichText";

/**
 * Task Force on AI and Idea Factory, laid out exactly like a Research area's
 * own page (see projects.research.$slug.tsx): eyebrow, title, write-up, then
 * its outputs -- except there's no single "Outputs" heading over them here.
 * They're just called what they are, Activities and Publications, each its
 * own collapsible section, newest first. Both pages share this one
 * component (parameterized by which activity line to fetch) so they can't
 * drift into two slightly different implementations of the same page.
 */
export function ActivityLinePage({
  activityLine,
  eyebrow,
  eyebrowColor,
  fallbackTitle,
}: {
  activityLine: ActivityLine;
  eyebrow?: string;
  eyebrowColor?: string;
  fallbackTitle: string;
}) {
  const { t, lang, isArabic } = useLanguage();

  const { data: item, isLoading } = useQuery(activityLineQuery(activityLine));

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

  const titleFormatted = item ? formatted(item, "title", lang === "ar") : { text: fallbackTitle };
  const title = titleFormatted.text;
  // Featured Images in the admin, in their order, shown in turn; a page saved
  // before there could be several has just its one `image`.
  const pictures = populated<PayloadMedia>(item?.images);
  if (pictures.length === 0 && item?.image) pictures.push(item.image);
  const slides = pictures
    .map((picture) => ({ src: mediaUrl(picture), srcSet: mediaSrcSet(picture) }))
    .filter((slide) => slide.src);
  const image = slides[0]?.src ?? "";
  const slidesRatio =
    pictures[0]?.width && pictures[0]?.height ? pictures[0].width / pictures[0].height : undefined;
  // Chosen per page in the admin, under its featured image (ActivityLines.ts
  // in the backend): full screen behind the title, or above the write-up.
  const imageAsBackdrop = !!image && item?.imageDisplay === "backdrop";
  // The visitor's own language only, matching how a Research area's page
  // reads: an entry written up only in the other language is announced as
  // untranslated rather than silently served in it.
  const body = lang === "ar" ? item?.contentAr : item?.content;
  const untranslated = !hasProse(body) && hasProse(lang === "ar" ? item?.content : item?.contentAr);

  const forums = populated<PayloadActivity>(item?.relatedForums);
  // Idea Factory's own copy of the Forums page, newest first as there -- the
  // ledger groups consecutive runs of a year, so the order matters.
  const ledgerForums = populated<PayloadActivity>(item?.forumsLedger).sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
  );
  // Picked in the admin's Working Group section (Task Force on AI); unpublished
  // people come back as bare ids and drop out here.
  const team = populated<PayloadParticipant>(item?.team);
  const publications = [
    ...tagged(populated<PayloadPublication>(item?.relatedBooks), "books"),
    ...populated<PayloadPublication>(item?.relatedPapers),
    ...populated<PayloadPublication>(item?.relatedReports),
    ...populated<PayloadPublication>(item?.relatedBrochures),
    ...populated<PayloadPublication>(item?.relatedTheses),
    ...populated<PayloadPublication>(item?.relatedAudiovisual),
    ...populated<PayloadPublication>(item?.relatedPosters),
  ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  return (
    <PageLayout>
      {imageAsBackdrop ? (
        <BackdropHero
          eyebrow={eyebrow}
          eyebrowColor={eyebrowColor}
          title={<FormattedText {...titleFormatted} />}
          slides={slides}
          zoom={item?.imageZoom !== false}
          focus={item?.imageFocus ?? "center"}
          shade={item?.imageShade ?? "medium"}
        />
      ) : (
        <PageHero
          eyebrow={eyebrow}
          eyebrowColor={eyebrowColor}
          title={<FormattedText {...titleFormatted} />}
        />
      )}

      <article
        className={"max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-12" + (isArabic ? " text-right" : "")}
      >
        <PageIntro
          title={title}
          image=""
          slides={imageAsBackdrop ? [] : slides}
          slidesRatio={slidesRatio}
          body={body}
          untranslated={untranslated}
        />

        {(forums.length > 0 ||
          ledgerForums.length > 0 ||
          publications.length > 0 ||
          team.length > 0) && (
          <div className="mt-16 border-t border-border/60">
            {forums.length > 0 && (
              <OutputSection title={isArabic ? "الأنشطة" : "Activities"} count={forums.length}>
                <ForumGrid items={forums} />
              </OutputSection>
            )}
            {ledgerForums.length > 0 && (
              <OutputSection title={t("activities.forums")} count={ledgerForums.length}>
                <ForumsLedger items={ledgerForums} bare onlyUsedTypes />
              </OutputSection>
            )}
            {publications.length > 0 && (
              <OutputSection
                title={isArabic ? "المنشورات" : "Publications"}
                count={publications.length}
              >
                <PublicationGrid items={publications} showDownload />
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
        )}
      </article>
    </PageLayout>
  );
}

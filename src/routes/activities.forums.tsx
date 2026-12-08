import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ForumsLedger, type ForumFilter } from "@/components/ForumsLedger";
import { PageLayout, PageHero } from "@/components/PageLayout";
import { useLanguage } from "@/contexts/LanguageContext";
import { type ForumType } from "@/lib/payload";
import { SECTION_COLORS } from "@/lib/sectionColors";
import { forumsQuery } from "@/lib/queries";

/**
 * ?type=seminar (etc) preselects a tab -- used by the old /activities/seminars
 * and /activities/conferences links, which redirect here (see those routes).
 * ?open=<id> deep-links to one entry -- used by a photo tagged with the
 * activity it's from (see PhotoGallery's "Read more" button) -- opening it and
 * scrolling it into view once the list has loaded.
 */
type ForumsSearch = { type?: ForumFilter; open?: string };

export const Route = createFileRoute("/activities/forums")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(forumsQuery);
  },
  validateSearch: (search: Record<string, unknown>): ForumsSearch => {
    const forumTypes: readonly string[] = [
      "seminar",
      "roundtable",
      "workshop",
      "conference",
      "encounters",
    ];
    return {
      type: forumTypes.includes(search.type as string) ? (search.type as ForumType) : undefined,
      open: typeof search.open === "string" ? search.open : undefined,
    };
  },
  component: ForumsPage,
});

function ForumsPage() {
  const { t } = useLanguage();
  const { type, open } = Route.useSearch();
  const { data: items = [], isLoading } = useQuery(forumsQuery);

  return (
    <PageLayout>
      <PageHero
        eyebrow={t("activities")}
        eyebrowColor={SECTION_COLORS.activities}
        title={t("activities.forums")}
      />
      <ForumsLedger items={items} isLoading={isLoading} initialType={type} initialOpenId={open} />
    </PageLayout>
  );
}

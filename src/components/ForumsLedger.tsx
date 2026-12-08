import { useState } from "react";
import { ActivityLedger } from "@/components/ActivityLedger";
import { useLanguage, type TranslationKey } from "@/contexts/LanguageContext";
import { type ForumType, type PayloadActivity } from "@/lib/payload";

export type ForumFilter = "all" | ForumType;

const FILTERS: { value: ForumFilter; labelKey: TranslationKey }[] = [
  { value: "all", labelKey: "forums.filter.all" },
  { value: "seminar", labelKey: "forums.filter.seminar" },
  { value: "roundtable", labelKey: "forums.filter.roundtable" },
  { value: "workshop", labelKey: "forums.filter.workshop" },
  { value: "conference", labelKey: "forums.filter.conference" },
  { value: "encounters", labelKey: "forums.filter.encounters" },
];

/**
 * The Forums page's list: filter tabs by forum type over the dated ledger.
 * Shared by /activities/forums and Idea Factory's own copy of it, so the two
 * can't drift apart.
 *
 * `bare` drops the page-width container, for a page that already has one.
 * With `onlyUsedTypes`, a hand-picked list shows tabs only for the types it
 * holds, and none at all when it holds just one: a tab that empties the list
 * is no use to anyone.
 */
export function ForumsLedger({
  items,
  isLoading = false,
  initialType = "all",
  initialOpenId,
  bare = false,
  onlyUsedTypes = false,
}: {
  items: PayloadActivity[];
  isLoading?: boolean;
  initialType?: ForumFilter;
  initialOpenId?: string;
  bare?: boolean;
  onlyUsedTypes?: boolean;
}) {
  const { t, isArabic } = useLanguage();
  const [active, setActive] = useState<ForumFilter>(initialType);

  const used = new Set(items.map((item) => item.forumType).filter(Boolean));
  const filters = onlyUsedTypes
    ? FILTERS.filter((filter) => filter.value === "all" || used.has(filter.value))
    : FILTERS;
  const showFilters = filters.length > 2 || !onlyUsedTypes;

  const filtered = active === "all" ? items : items.filter((item) => item.forumType === active);

  return (
    <>
      {showFilters && (
        <div className={bare ? "" : "max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8"}>
          <div
            className={"flex flex-wrap gap-2" + (isArabic ? " justify-end" : "")}
            dir={isArabic ? "rtl" : "ltr"}
          >
            {filters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setActive(filter.value)}
                className={[
                  "px-4 py-1.5 rounded-full text-sm font-medium border transition-all duration-150",
                  active === filter.value
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:border-accent hover:text-accent bg-background",
                  isArabic ? "font-arabic" : "",
                ].join(" ")}
              >
                {t(filter.labelKey)}
              </button>
            ))}
          </div>
        </div>
      )}

      <ActivityLedger
        items={filtered}
        isLoading={isLoading}
        empty={t("forums.empty")}
        initialOpenId={initialOpenId}
        bare={bare}
      />
    </>
  );
}

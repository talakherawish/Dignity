/**
 * The rounded outline button used for an item's actions -- View, Download, Go
 * to source, Read online -- on the Databases and Readings pages.
 */
export const PILL_BUTTON =
  "inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm text-foreground/80 transition-colors hover:border-accent/40 hover:text-accent";

/** The small capitals over an item on the Databases and Readings pages: its type. */
export const smallCaps = (isArabic: boolean) =>
  "uppercase tracking-[0.2em] " + (isArabic ? "text-[15px]" : "text-[10px] md:text-[11px]");

import { useNavigate } from "@tanstack/react-router";
import { ExternalLink, FileText, Play } from "lucide-react";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { TranslationNotice } from "@/components/TranslationNotice";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  formatDate,
  formatFileSize,
  isYoutubeLink,
  openFileInNewTab,
  resolveAttachment,
  youtubeEmbedUrl,
  youtubeThumbnailFallback,
  type PayloadPublication,
  type PublicationCollection,
} from "@/lib/payload";
import { FormattedText } from "./RichText";
import { ParticipantLink } from "@/components/ParticipantModal";
import { DownloadMenu } from "./DownloadMenu";

/**
 * The document card shown by every publication-shaped grid on the site —
 * Publications, Clippings, and both grids on a research entry's page.
 *
 * All four were the same markup pasted four times, which is how they drifted:
 * some bottom-aligned the title, some italicised quoted titles, and the
 * download button sat on the title's own line in three of them. That last one
 * was the real cost — a 32px button plus its gap took 27% of the title's width
 * on a phone, leaving an 86px column that broke "Decolonizing Knowledge
 * Production…" across ten lines at eleven characters each.
 *
 * The title now gets the card's full width and the action sits in its own row
 * pinned to the bottom, so it also lines up across cards in a row.
 */

/**
 * Card width per breakpoint, shared so the four grids can't drift apart.
 *
 * One column on phones: at the old two-up the card was 160px wide, which no
 * amount of typographic tuning could make a readable measure. Two from `sm`,
 * four from `lg` — the steps the grids already used, less their share of the
 * gap.
 */
const CARD_WIDTH = "w-full sm:w-[calc(50%-0.75rem)] lg:w-[calc(25%-1.125rem)]";

/**
 * Width for a YouTube video card — a 16:9 thumbnail squeezed into the
 * 25%-wide document column reads tiny and cropped. Staying two-up at every
 * breakpoint from `sm` keeps the well close to a real YouTube thumbnail's
 * size. `linkUrl` can also hold a non-video external link (a Paper's journal
 * page, say), which stays at the narrower `CARD_WIDTH` — only a detected
 * YouTube URL gets the wide treatment.
 */
const VIDEO_CARD_WIDTH = "w-full sm:w-[calc(50%-0.75rem)]";

/**
 * How a grid shows its items:
 * - `side`: a short card, cover beside the title, two to a row. For things
 *   known by their title: books, theses, and mixed lists.
 * - `entry`: `side` with one rounded outline around the whole entry, the cover
 *   filling it edge to edge and the text centred beside it; its page is split by research
 *   line. For papers and reports.
 * - `cover`: a small cover with the title centred under it, six to a row. For things
 *   known by their picture: posters and brochures.
 * - `card`: the full-height card, for videos and press clippings.
 *
 * A video keeps the full card in every layout, since it plays in place.
 */
export type PublicationLayout = "side" | "entry" | "cover" | "card";

/** The layout each publication type uses wherever it is listed on its own. */
export const PUBLICATION_LAYOUT: Record<PublicationCollection, PublicationLayout> = {
  books: "side",
  papers: "entry",
  reports: "entry",
  theses: "side",
  posters: "cover",
  brochures: "cover",
  audiovisual: "card",
};

/** On hover a soft shadow rises behind the card; the cover itself stays still. */
const SHADOW_EASE =
  "transition-[box-shadow,border-color] duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none";

/** Each layout's columns, for its grid and its loading skeleton. */
export const PUBLICATION_COLUMNS: Record<PublicationLayout, string> = {
  side: "grid grid-cols-1 lg:grid-cols-2 gap-5",
  entry: "grid grid-cols-1 lg:grid-cols-2 gap-6",
  cover:
    "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 sm:gap-x-6 gap-y-14",
  card: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6",
};

/**
 * flex-wrap rather than grid so a partly-filled last row centres instead of
 * hugging the leading edge — a section with two entries would otherwise sit
 * alone in the first two of four columns. items-start rather than the
 * default stretch: a card whose preview carries its own aspect ratio can be a
 * different height than its row-mates, and stretch would pad the shorter
 * ones with blank space to match.
 */
export function PublicationCardGrid({
  children,
  layout = "card",
}: {
  children: ReactNode;
  layout?: PublicationLayout;
}) {
  const { isArabic } = useLanguage();
  return (
    <div
      className={
        layout === "card"
          ? "flex flex-wrap items-start justify-center gap-6"
          : PUBLICATION_COLUMNS[layout]
      }
      dir={isArabic ? "rtl" : "ltr"}
    >
      {children}
    </div>
  );
}

/** A tagged author -- picked from Participants in the admin rather than typed. */
export type PublicationCardAuthor = { id: string; name: string; nameAr?: string };

type PublicationCardProps = {
  title: string;
  titleAr?: string;
  /** The title's bold and italic, when it has any -- see FormattedText. */
  titleRich?: unknown;
  titleRichAr?: unknown;
  author?: string;
  authorAr?: string;
  /** Takes precedence over `author`/`authorAr` when non-empty -- see the field's own admin description on Publications.ts. */
  authorParticipants?: PublicationCardAuthor[];
  date?: string;
  /** Thumbnail to show in the preview well; a file icon stands in when absent. */
  previewUrl?: string;
  /** Smaller copies of `previewUrl` -- see mediaSrcSet. */
  previewSrcSet?: string;
  /**
   * Pixel dimensions of `previewUrl`, when known. The well is sized to this
   * ratio so the image shows in full rather than being cropped into a shape
   * chosen for it. Falls back to a fixed document/clipping ratio when either
   * is missing — an upload made before Payload recorded dimensions.
   */
  previewWidth?: number;
  previewHeight?: number;
  /** Arabic-only counterparts to the preview above, when the Arabic PDF is a different document -- see resolveAttachment. */
  previewUrlAr?: string;
  previewSrcSetAr?: string;
  previewWidthAr?: number;
  previewHeightAr?: number;
  /**
   * Shape of the preview well when its ratio isn't known. Documents fall back
   * to A4 proportions, clippings to something squarer, and `none` drops the
   * well for items carrying no media at all.
   */
  preview?: "document" | "clipping" | "none";
  /** Attached file — opened in a new tab, with a separate download action. */
  fileUrl?: string;
  /** The file's real type, so it can be made to preview in place — see
   * openFileInNewTab. */
  fileMimeType?: string;
  /** Arabic-only counterpart to `fileUrl`, when the two differ — see resolveAttachment. */
  fileUrlAr?: string;
  fileMimeTypeAr?: string;
  /** Bytes, shown in the download button's tooltip via formatFileSize. */
  fileSize?: number;
  fileSizeAr?: number;
  /** External destination (YouTube), which makes the thumbnail clickable and
   * swaps the file actions for a play button. */
  linkUrl?: string;
  /** Arabic-only counterpart to `linkUrl`, when the two differ. */
  linkUrlAr?: string;
  /** The file's own name, for naming its download -- see DownloadMenu. */
  fileName?: string;
  fileNameAr?: string;
  /** Uploaded alternatives (the Word original, an image...), each its own download. */
  otherFormats?: PayloadPublication["otherFormats"];
  /** A book's page address -- see bookPage. Pressing the card opens that page. */
  pageSlug?: string;
  /** See PublicationLayout. */
  layout?: PublicationLayout;
  /** The research lines it belongs to, named at the foot of a `side` card. */
  researchLines?: { title: string; titleAr?: string }[];
  /** Headings inside a section that already has its own h3 pass "h4". */
  as?: "h3" | "h4";
};

export function PublicationCard({
  title,
  titleAr,
  titleRich,
  titleRichAr,
  author,
  authorAr,
  authorParticipants,
  date,
  previewUrl,
  previewSrcSet,
  previewWidth,
  previewHeight,
  previewUrlAr,
  previewSrcSetAr,
  previewWidthAr,
  previewHeightAr,
  preview = "document",
  fileUrl,
  fileMimeType,
  fileUrlAr,
  fileMimeTypeAr,
  fileSize,
  fileSizeAr,
  fileName,
  fileNameAr,
  otherFormats,
  pageSlug,
  linkUrl,
  linkUrlAr,
  layout: gridLayout = "card",
  researchLines,
  as: Heading = "h3",
}: PublicationCardProps) {
  const { t, lang, isArabic } = useLanguage();
  const isAr = lang === "ar";
  const navigate = useNavigate();
  // Whether a video's embedded player has been started in place of its
  // thumbnail -- see the well markup below. Per-card local state, since only
  // the card the visitor clicked should start playing.
  const [isPlaying, setIsPlaying] = useState(false);
  const displayTitle = isAr ? (titleAr ?? title) : title;
  const displayAuthor = isAr ? (authorAr ?? author) : author;
  // Participants picked in the admin win over a typed name -- see the field's
  // own admin description on Publications.ts ("either write them by hand or
  // pick them from the list").
  const authorTags =
    authorParticipants && authorParticipants.length > 0
      ? authorParticipants.map((p) => ({ id: p.id, name: isAr ? (p.nameAr ?? p.name) : p.name }))
      : undefined;
  const watchLabel = isArabic ? "مشاهدة الفيديو" : "Watch video";
  const openLabel = isArabic ? "افتح في علامة تبويب جديدة" : "Open in a new tab";
  const watchOnYoutubeLabel = t("publications.watchOnYoutube");

  // File and link are independent per language (see resolveAttachment): a
  // plain value with no Arabic counterpart is shared across both languages,
  // while an Arabic-only value means an English reader sees a fallback notice
  // instead of the action row.
  const resolvedLink = resolveAttachment(linkUrl, linkUrlAr, isAr);
  const resolvedFile = resolveAttachment(fileUrl, fileUrlAr, isAr);
  const resolvedFileMimeType = isAr && fileUrlAr ? fileMimeTypeAr : fileMimeType;
  const sizeLabel = formatFileSize(isAr && fileUrlAr ? fileSizeAr : fileSize);
  linkUrl = resolvedLink.value;
  fileUrl = resolvedFile.value;
  const attachmentMissing = !linkUrl && !fileUrl && (resolvedLink.missing || resolvedFile.missing);

  // The preview follows the file, so the Arabic reader sees the thumbnail of the
  // Arabic PDF. Falls back to the shared one when no Arabic copy has its own.
  if (isAr && previewUrlAr) {
    previewUrl = previewUrlAr;
    previewSrcSet = previewSrcSetAr;
    previewWidth = previewWidthAr;
    previewHeight = previewHeightAr;
  }

  const isVideo = isYoutubeLink(linkUrl);
  const layout = isVideo ? "card" : gridLayout;
  const entry = layout === "entry";
  const side = layout === "side" || entry;
  // Only the full card takes its cover's own shape; the short ones give every
  // cover the same box, so the rows line up.
  const knownRatio =
    layout === "card" && previewWidth && previewHeight ? previewWidth / previewHeight : undefined;
  // A folded brochure is wider than it is tall: shown whole rather than cropped.
  const showWhole =
    !!knownRatio ||
    (layout === "cover" && !!previewWidth && !!previewHeight && previewWidth > previewHeight);

  const thumbnail = previewUrl ? (
    <img
      src={previewUrl}
      srcSet={previewSrcSet}
      sizes={
        side
          ? "132px"
          : layout === "cover"
            ? "(min-width: 640px) 200px, 50vw"
            : "(min-width: 1024px) 300px, (min-width: 640px) 50vw, 100vw"
      }
      alt=""
      // Cover only stands in for a ratio we don't actually know; once the well
      // is sized to the image's own ratio there is nothing left to crop, and
      // contain guards the rare case where max-h below still clamps it.
      className={"w-full h-full " + (showWhole ? "object-contain" : "object-cover object-top")}
      onError={(e) => {
        // maxresdefault does not exist for every video — drop to the
        // always-present, equally unpadded mq still rather than showing a
        // broken image.
        const img = e.currentTarget;
        const fallback = youtubeThumbnailFallback(linkUrl ?? "");
        if (fallback && img.src !== fallback) img.src = fallback;
      }}
    />
  ) : (
    <FileText className="h-10 w-10 text-muted-foreground/50" />
  );

  const wellClass =
    (side
      ? "absolute inset-0 " + (entry ? "rounded-s-[11px] " : "")
      : layout === "cover"
        ? "aspect-[1/1.3] border border-border rounded-xl "
        : (knownRatio
            ? ""
            : isVideo
              ? "aspect-video "
              : preview === "clipping"
                ? "aspect-[3/4] "
                : "aspect-[1/1.41] ") + "max-h-[26rem] ") +
    "bg-secondary/20 overflow-hidden flex items-center justify-center";
  const wellStyle = knownRatio ? { aspectRatio: String(knownRatio) } : undefined;

  const actionButtonClass =
    "shrink-0 inline-flex items-center justify-center h-8 w-8 rounded-full border border-border text-foreground/70 hover:text-accent hover:border-accent/40 transition-colors";

  // For a video, the well itself plays the video in place (below) -- this
  // button is the escape hatch to watch on youtube.com proper instead. A
  // non-video link (e.g. a Paper's journal page) has no embedded form, so it
  // keeps the older "this button is the only way there" Play affordance.
  //
  // A file has no bottom-row action of its own: the whole card opens it (see
  // canOpenFile below), and downloading is a small button overlaid on the well
  // instead of a second row competing with the title for height. That row
  // was the tight fit on the four-up document cards -- Papers, Posters,
  // Reports -- whose narrower column already gives a long title little room.
  // An item carrying a file *and* a link keeps this button for the link, so
  // both are reachable.
  const action = linkUrl ? (
    isVideo ? (
      <a
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={watchOnYoutubeLabel}
        title={watchOnYoutubeLabel}
        className={actionButtonClass}
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    ) : (
      <a
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={watchLabel}
        title={watchLabel}
        className={actionButtonClass}
      >
        <Play className="h-3.5 w-3.5 translate-x-[1px]" fill="currentColor" />
      </a>
    )
  ) : null;

  /**
   * Every attached file behaves the same way: pressing the card opens it in a
   * new tab to read, and the badge on the well downloads it. Any external link
   * the item also carries keeps its own button in the row below, so nothing is
   * out of reach.
   *
   * This used to be `!linkUrl && !!fileUrl` -- a card carrying both lost the
   * card press and the download badge, and its well linked out instead, which
   * left the PDF on "Decolonizing Knowledge Production" reachable from nowhere
   * on the page. Only a video still outranks the file: there the well plays in
   * place, which is the more useful thing to press.
   *
   * A book's card opens the book's own page instead (pageSlug), where it can be
   * read in the page; the badge still downloads it.
   */
  const canOpenFile = (!!fileUrl || !!pageSlug) && !isVideo;
  const openFile = () => {
    if (pageSlug) void navigate({ to: "/publications/books/$slug", params: { slug: pageSlug } });
    else if (fileUrl) openFileInNewTab(fileUrl, resolvedFileMimeType);
  };
  const handleCardKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    openFile();
  };

  // A video plays inline in place of its thumbnail once clicked, rather
  // than only ever sending the visitor away to youtube.com (that's what
  // the action button below is for). A file's well is plain -- the whole
  // card (above) is already the click target -- and it is checked before
  // the link, so a card carrying both doesn't follow the link and open
  // the file at the same press. A link with no file opens on its own
  // site; anything else stays a plain well, carrying no click at all.
  const well =
    preview !== "none" &&
    (isVideo && isPlaying ? (
      <div className={wellClass} style={wellStyle}>
        <iframe
          src={youtubeEmbedUrl(linkUrl)}
          title={displayTitle}
          className="w-full h-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
    ) : isVideo && linkUrl ? (
      <button
        type="button"
        onClick={() => setIsPlaying(true)}
        aria-label={watchLabel}
        className={"group relative block w-full " + wellClass}
        style={wellStyle}
      >
        <div className="w-full h-full">{thumbnail}</div>
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex items-center justify-center h-12 w-12 rounded-full bg-black/60 text-white transition-colors group-hover:bg-black/75">
            <Play className="h-5 w-5 translate-x-[1px]" fill="currentColor" />
          </span>
        </span>
      </button>
    ) : canOpenFile ? (
      <div className={"group w-full " + wellClass} style={wellStyle}>
        <div className="w-full h-full">{thumbnail}</div>
      </div>
    ) : linkUrl ? (
      <a
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={watchLabel}
        className={"group block " + wellClass}
        style={wellStyle}
      >
        <div className="w-full h-full">{thumbnail}</div>
      </a>
    ) : (
      <div className={wellClass} style={wellStyle}>
        {thumbnail}
      </div>
    ));

  // Download for a file lives here instead of a row under the title --
  // the whole card already opens it (see the wrapper's onClick above),
  // so this only needs to carry the second, less-common action. It's
  // pinned to the well's corner, matching the video play button's dark
  // badge so it reads over any thumbnail.
  const downloadBadge = canOpenFile && fileUrl && (
    <DownloadMenu
      fileUrl={fileUrl}
      fileName={isAr && fileUrlAr ? fileNameAr : fileName}
      fileMimeType={resolvedFileMimeType}
      fileSize={isAr && fileUrlAr ? fileSizeAr : fileSize}
      otherFormats={otherFormats}
      label={t("publications.download")}
      buttonClass={side ? actionButtonClass + " bg-card" : undefined}
    />
  );

  // Shared by every layout: the card itself is the click target for a file --
  // there's no separate "view" button to carry it. role/tabIndex/onKeyDown make
  // that work for keyboard and screen-reader users the way a real link or button
  // would.
  const openProps = canOpenFile
    ? {
        role: "button" as const,
        tabIndex: 0,
        onClick: openFile,
        onKeyDown: handleCardKeyDown,
        "aria-label": layout === "card" ? t("publications.view") : displayTitle,
        title: sizeLabel ? `${displayTitle} (${sizeLabel})` : displayTitle,
      }
    : {};

  // Picked participants link to their profile; a typed name that isn't in the
  // Working Group follows them as plain text, joined by "and" / "و".
  const authors =
    authorTags || displayAuthor ? (
      <>
        {authorTags?.map((tag, index) => (
          <span key={tag.id}>
            <ParticipantLink
              id={tag.id}
              className="hover:text-accent hover:underline underline-offset-2"
            >
              {tag.name}
            </ParticipantLink>
            {index < authorTags.length - 1 ? ", " : ""}
          </span>
        ))}
        {authorTags && displayAuthor && (isAr ? " و" : " and ")}
        {displayAuthor}
      </>
    ) : null;

  const titleText = (
    <FormattedText rich={isAr && titleAr != null ? titleRichAr : titleRich} text={displayTitle} />
  );

  if (layout !== "card") {
    // The year alone: many of these dates are only known to the year, and were
    // entered as 1 January.
    const year = date ? new Date(date).getFullYear() || null : null;
    const lines = side
      ? (researchLines ?? []).map((l) => (isAr ? l.titleAr || l.title : l.title))
      : [];
    // An entry centres its text beside the cover, so its button sits in the
    // far bottom corner, not under the text, where it would push it off centre.
    const foot = (action && !entry) || attachmentMissing || lines.length > 0;
    return (
      <div
        className={
          "group relative min-w-0 " +
          (side
            ? (entry ? "rounded-xl min-h-40 sm:min-h-52 " : "rounded-sm min-h-36 sm:min-h-44 ") +
              "flex text-start border border-border bg-card hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.3)] " +
              SHADOW_EASE
            : "flex flex-col text-center") +
          (canOpenFile ? " cursor-pointer" : "")
        }
        {...openProps}
      >
        {/* No overflow-hidden on the card: the download menu opens past its edge. */}
        {preview !== "none" && (
          <div
            className={
              "relative shrink-0 " +
              (entry
                ? "w-[108px] sm:w-[147px]" // a page's own proportions at the entry's usual height
                : side
                  ? "w-[100px] sm:w-[132px] border-e border-border"
                  : "w-full rounded-xl group-hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.3)] " +
                    SHADOW_EASE)
            }
          >
            {well}
            {!side && downloadBadge}
          </div>
        )}
        {/* In the card's far top corner, away from the cover; the text keeps clear
            of that column (pe-14 below). */}
        {side && downloadBadge}
        {/* Pressing the card does the same, but nothing says so: this button does,
            for anyone who wants to read without downloading. Under the download
            button, so the two share one column. */}
        {side && canOpenFile && fileUrl && !pageSlug && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openFile();
            }}
            onKeyDown={(e) => e.stopPropagation()}
            aria-label={openLabel}
            title={openLabel}
            className={
              "absolute end-2 top-11 sm:end-3 sm:top-[3.25rem] bg-card " + actionButtonClass
            }
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </button>
        )}
        <div
          className={
            "flex min-w-0 flex-1 flex-col " +
            (entry
              ? "justify-center ps-4 pe-13 py-3 sm:ps-6 sm:pe-16 sm:py-4"
              : side
                ? "ps-3.5 pe-13 py-3 sm:ps-5 sm:pe-16 sm:py-4"
                : "pt-2.5")
          }
        >
          <Heading
            className={
              "font-serif text-primary text-pretty break-words transition-colors duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] " +
              (side
                ? "text-base sm:text-lg leading-snug sm:leading-snug"
                : "text-sm leading-snug") +
              (canOpenFile ? " group-hover:text-accent" : "")
            }
          >
            {titleText}
          </Heading>
          {(authors || year) && (
            <p
              className={
                "font-serif text-muted-foreground " + (side ? "mt-1.5 text-sm" : "mt-1 text-xs")
              }
            >
              {authors}
              {authors && year ? " · " : ""}
              {year}
            </p>
          )}
          {foot && (
            <div
              className={
                "flex items-end gap-3 pt-2.5 " +
                (side ? "justify-between" : "justify-center") +
                (entry ? "" : " mt-auto")
              }
            >
              <p
                className={
                  "font-serif text-xs text-muted-foreground" + (side ? "" : " empty:hidden")
                }
              >
                {lines.join(isAr ? "، " : ", ")}
              </p>
              {(!entry && action) ||
                (attachmentMissing && (
                  <TranslationNotice compact className={side ? "text-end" : ""} />
                ))}
            </div>
          )}
        </div>
        {entry && action && (
          <div className="absolute bottom-2 end-2 sm:bottom-3 sm:end-3">{action}</div>
        )}
      </div>
    );
  }

  return (
    <div
      className={
        (isVideo ? VIDEO_CARD_WIDTH : CARD_WIDTH) +
        (isVideo || (linkUrl && !fileUrl) ? " rounded-xl" : " rounded-sm") +
        " relative border border-border bg-card overflow-hidden hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.3)] flex flex-col " +
        SHADOW_EASE +
        (canOpenFile ? " cursor-pointer" : "")
      }
      {...openProps}
    >
      {well}

      {/* A video's button sits beside its title, not in a row of its own, so
          the strip under the picture is only as tall as its text. */}
      <div
        className={
          "text-start " +
          (isVideo ? "flex items-center gap-3 px-4 py-3" : "p-5 flex flex-col flex-1")
        }
      >
        <div className={isVideo ? "min-w-0 flex-1" : undefined}>
          {(date || displayAuthor || authorTags) && (
            <div className="text-[11px] uppercase tracking-widest text-muted-foreground font-semibold mb-1.5">
              {date && <div>{formatDate(date, isAr ? "ar" : "en")}</div>}
              {/* normal-case: a person's name isn't a label like the date above
                it -- shouting it in caps reads as wrong, not stylised. */}
              {authors && <div className="normal-case font-serif">{authors}</div>}
            </div>
          )}

          {/* text-balance evens out the last line; hyphens-auto and break-words
            keep a word longer than the column (e.g. "Decolonizing") from
            overflowing it. The document language is on <html>, which is what
            hyphenation resolves against. */}
          <Heading className="font-serif text-sm text-primary leading-snug text-balance hyphens-auto break-words">
            {titleText}
          </Heading>
        </div>

        {action ? (
          isVideo ? (
            action
          ) : (
            <div className="mt-auto pt-4 flex justify-end">{action}</div>
          )
        ) : (
          attachmentMissing && <TranslationNotice compact className="mt-auto pt-4 text-end" />
        )}
      </div>

      {downloadBadge}
    </div>
  );
}

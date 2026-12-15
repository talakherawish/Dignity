/**
 * Payload CMS API client
 * Fetches published content from the Payload backend.
 * Falls back gracefully (returns []) if the backend is unreachable.
 */

const PAYLOAD_URL =
  (import.meta.env.VITE_PAYLOAD_URL as string | undefined) ?? "http://localhost:3000";

// ── Types ──────────────────────────────────────────────────────────────────

export type PayloadMedia = {
  url: string;
  /** Used to bust the CDN cache when a file is re-cropped -- see mediaUrl. */
  updatedAt?: string;
  alt?: string;
  mimeType?: string;
  filename?: string;
  /**
   * Pixel dimensions Payload records for every image upload. The photo gallery
   * lays rows out from these, so it knows each picture's proportions before it
   * has loaded and never has to guess at a box to crop into.
   */
  width?: number;
  height?: number;
  /** Bytes, recorded by Payload for every upload -- see formatFileSize. */
  filesize?: number;
  thumbnail?: PayloadMedia;
  /** Smaller WebP copies of an image -- see mediaSrcSet. Null fields where the original was too small. */
  sizes?: Record<string, PayloadImageSize | undefined>;
};

export type PayloadImageSize = {
  url?: string | null;
  width?: number | null;
  height?: number | null;
};

type PayloadCoverSpot = { x?: number; y?: number; zoom?: number };
/** Set per place since the tool's second version; the first stored one spot (x, y, zoom) for all. */
type PayloadCoverFrames = PayloadCoverSpot & {
  desktop?: PayloadCoverSpot;
  phone?: PayloadCoverSpot;
  page?: PayloadCoverSpot;
};

export type PayloadNews = {
  id: string;
  title: string;
  titleAr?: string;
  date: string;
  excerpt?: string;
  excerptAr?: string;
  content?: unknown;
  contentAr?: unknown;
  image?: PayloadMedia;
  /** Which part of the cover shows in each place it's cropped -- see coverFrames in data/articles. */
  imageFrame?: PayloadCoverFrames | null;
};

type PayloadGalleryItem = {
  id?: string;
  image?: PayloadMedia;
  caption?: string;
  captionAr?: string;
};

/**
 * One file attached to a forum, with the name it's shown under. Both names are
 * required in the CMS, so a card always has something to be labelled with.
 */
export type PayloadForumAttachment = {
  id?: string;
  file?: PayloadMedia;
  title?: string;
  titleAr?: string;
};

/** The five sub-types shown as filter tabs on Activities -> Forums. */
export type ForumType = "seminar" | "roundtable" | "workshop" | "conference" | "encounters";

export type PayloadActivity = {
  id: string;
  title: string;
  titleAr?: string;
  type: "seminar" | "conference" | "meeting" | "windsor-birzeit";
  date: string;
  /**
   * Which Forum sub-type this item is. Required on the Forums collection
   * going forward, but a handful of documents migrated in from the old,
   * separate Meetings collection were left without one rather than guess at
   * their type -- so still optional here until every one of those is tagged.
   */
  forumType?: ForumType;
  content?: unknown;
  contentAr?: unknown;
  image?: PayloadMedia;
  gallery?: PayloadGalleryItem[];
  /** Programme, concept note, slides -- whatever was attached to the event. */
  attachments?: PayloadForumAttachment[];
  /** People who took part, shown under Additional Information once the entry is open. */
  participants?: (PayloadParticipant | string)[];
};

/**
 * Task Force on AI, Idea Factory, and Windsor-Birzeit: each its own Payload
 * collection (slug doubles as the activity line's identity), a sibling of
 * Research/Forums under Activities in the admin, holding a single document
 * shaped like a Research line -- a title and write-up, plus the real
 * Forums/Publications items attached to it. See fetchActivityLine.
 */
export type ActivityLine = "task-force-ai" | "idea-factory" | "windsor-birzeit";

type PayloadActivityLine = {
  id: string;
  title: string;
  titleAr?: string;
  content?: unknown;
  contentAr?: unknown;
  image?: PayloadMedia;
  /** Featured Images, shown in turn in this order; `image` is always the first. */
  images?: (PayloadMedia | string)[];
  /** Set in the admin under the featured image -- see BackdropHero. */
  imageDisplay?: "backdrop" | "inline" | null;
  imageZoom?: boolean | null;
  imageFocus?: "center" | "top" | "bottom" | null;
  imageShade?: "light" | "medium" | "dark" | null;
  relatedForums?: (PayloadActivity | string)[];
  /** Idea Factory only: forums listed the way the Forums page lists them -- see ForumsLedger. */
  forumsLedger?: (PayloadActivity | string)[];
  relatedBooks?: (PayloadPublication | string)[];
  relatedPapers?: (PayloadPublication | string)[];
  relatedReports?: (PayloadPublication | string)[];
  relatedBrochures?: (PayloadPublication | string)[];
  relatedTheses?: (PayloadPublication | string)[];
  relatedAudiovisual?: (PayloadPublication | string)[];
  relatedPosters?: (PayloadPublication | string)[];
  /** Task Force on AI only: its Working Group, shown last -- see WorkingGroupList. */
  team?: (PayloadParticipant | string)[];
};

export type PayloadPhoto = {
  id: string;
  /** Both optional: a photo that speaks for itself needs no caption or date. */
  title?: string;
  titleAr?: string;
  date?: string;
  image: PayloadMedia;
  /** The seminar/roundtable/workshop/conference this photo is from, if the admin linked one. */
  relatedActivity?: PayloadActivity | string;
  /** People shown in this photo, if any were tagged in the admin. */
  taggedParticipants?: (PayloadParticipant | string)[];
  /** Where each tagged person sits on the photo, in percent, keyed by participant id. */
  tagPositions?: Record<string, { x: number; y: number }> | null;
};

export type PayloadClipping = {
  id: string;
  title?: string;
  titleAr?: string;
  /** The title's bold and italic -- see formatted. */
  titleRich?: unknown;
  titleRichAr?: unknown;
  date?: string;
  image: PayloadMedia;
};

export type PayloadSticker = {
  id: string;
  /** Both optional: a sticker that speaks for itself needs no caption or date. */
  title?: string;
  titleAr?: string;
  date?: string;
  image: PayloadMedia;
};

export type PayloadParticipant = {
  id: string;
  name: string;
  nameAr?: string;
  title?: string;
  titleAr?: string;
  /** The role's bold and italic -- see formatted. */
  titleRich?: unknown;
  titleRichAr?: unknown;
  /** A PARTICIPANT_ROLES key, with "_f" for a woman -- see roleLabel. */
  category: string;
  email?: string;
  /** Shown as round icons beside the email icon -- see ProfileLinks. */
  links?: {
    id?: string;
    platform:
      | "linkedin"
      | "academia"
      | "orcid"
      | "researchgate"
      | "googleScholar"
      | "facebook"
      | "youtube"
      | "instagram"
      | "x"
      | "website";
    url: string;
  }[];
  bio?: string;
  bioAr?: string;
  photo?: PayloadMedia;
  /** Authors/speakers are hidden from the public Working Group page unless this is set -- see mapPayloadParticipant on that page. */
  showOnWorkingGroupPage?: boolean;
  /**
   * Keeps someone off the Working Group page whatever their role, without
   * unpublishing them -- a draft would be invisible to the public API
   * altogether, including on the forum that credits them. Checked by default
   * for everyone added from now on (see Participants.ts); absent on the people
   * who were already there, which reads as false, so they are unaffected.
   */
  hideFromWorkingGroupPage?: boolean;
  /** Has a page of their own, at /about/participants/<slug>, linked from the pop-up. */
  hasFullPage?: boolean;
  slug?: string;
  /** The full page's bio; the short `bio` stands in when this is empty. */
  fullBio?: unknown;
  fullBioAr?: unknown;
  /** Their work published outside this website, listed on the full page. */
  otherPublications?: {
    id?: string;
    title: string;
    titleAr?: string;
    publishedIn?: string;
    year?: string;
    link?: string;
  }[];
  /** Items that credit them but that they'd rather not list on their page. */
  hiddenFromPage?: { relationTo: string; value: string | { id: string } }[];
};

/**
 * One partner institution, shown on About -> Partners.
 *
 * Everything but the name is optional, because the first two arrived as a name
 * and a web address and nothing else -- see Partners.ts. The page is built to
 * read properly with any of it missing.
 */
export type PayloadPartner = {
  id: string;
  name: string;
  nameAr?: string;
  logo?: PayloadMedia;
  website?: string;
  /** A year on its own, or the first of a span -- never a full date. */
  startYear?: number;
  endYear?: number;
  description?: string;
  descriptionAr?: string;
};

/**
 * The roles in the admin's Role dropdown: English, then the Arabic for a man
 * and for a woman. Participants.ts in the backend keeps the same list -- add a
 * role to both.
 */
export const PARTICIPANT_ROLES: Record<string, [en: string, ar: string, arFemale?: string]> = {
  researcher: ["Researcher", "باحث", "باحثة"],
  senior_researcher: ["Senior Researcher", "باحث رئيسي", "باحثة رئيسية"],
  trainee_researcher: ["Trainee Researcher", "باحث متدرب", "باحثة متدربة"],
  visiting_researcher: ["Visiting Researcher", "باحث زائر", "باحثة زائرة"],
  researcher_coordinator: ["Researcher and Coordinator", "باحث ومنسق", "باحثة ومنسقة"],
  visiting_professor: ["Visiting Professor", "أستاذ زائر", "أستاذة زائرة"],
  fellow: ["Fellow", "زميل", "زميلة"],
  visitor: ["Visitor", "زائر", "زائرة"],
  student: ["Student", "طالب", "طالبة"],
  intern: ["Intern", "متدرب", "متدربة"],
  team_member: ["Team Member", "عضو الفريق", "عضوة الفريق"],
  practical_support: ["Practical Support", "الدعم العملي"],
  speaker: ["Speaker", "متحدث", "متحدثة"],
  author: ["Author", "مؤلف", "مؤلفة"],
};

/** The role without its "_f": a woman's role and a man's are the same role. */
export const baseRole = (category: string) => category.replace(/_f$/, "");

/** Shown under a participant's name when their entry has no title of its own. */
export function roleLabel(category: string): { en: string; ar: string } {
  const [en, ar, arFemale] = PARTICIPANT_ROLES[baseRole(category)] ?? ["", ""];
  return { en, ar: category.endsWith("_f") && arFemale ? arFemale : ar };
}

/**
 * The seven publication collections, one per entry under Publications in the
 * site's menu. Each is its own Payload collection — they were a single
 * collection with a `type` field until the CMS was rearranged to mirror the
 * navigation — so the value doubles as the API endpoint to read from.
 */
export type PublicationCollection =
  "books" | "papers" | "reports" | "brochures" | "theses" | "audiovisual" | "posters";

export type PayloadPublication = {
  id: string;
  title: string;
  titleAr?: string;
  /** The title's bold and italic -- see formatted. */
  titleRich?: unknown;
  titleRichAr?: unknown;
  author?: string;
  authorAr?: string;
  /** Picked from Participants instead of typed -- when set, shown instead of `author`/`authorAr`, each linking to that person's profile. */
  authorParticipants?: (PayloadParticipant | string)[];
  date: string;
  description?: unknown;
  descriptionAr?: unknown;
  file?: PayloadMedia;
  /** Only set when the Arabic file is a different document from `file` — see resolveAttachment. */
  fileAr?: PayloadMedia;
  image?: PayloadMedia;
  /** External destination for items that aren't uploads — a YouTube video, say. */
  link?: string;
  /** Only set when the Arabic destination differs from `link`. */
  linkAr?: string;
  /** Which research line(s) this is an output of -- see the publications listing pages' group-by-research-line view. */
  researchLines?: (PayloadResearchActivity | string)[];
  /** The same publication in other formats, each its own download -- see DownloadMenu. */
  otherFormats?: { id?: string; file?: PayloadMedia | string; label?: string; labelAr?: string }[];
  /** Which collection it came from -- not stored, set by tagged where it's fetched. */
  collection?: PublicationCollection;
  // A book's own page and the details it lists (Books only).
  slug?: string;
  isbn?: string;
  edition?: string;
  pageCount?: number;
  publisher?: string;
  publisherAr?: string;
  place?: string;
  placeAr?: string;
};

/** Marks where publications came from, so a book's card can lead to its page. */
export const tagged = (items: PayloadPublication[], collection: PublicationCollection) =>
  items.map((item) => ({ ...item, collection }));

/** A book's page address: its slug, or its id until it's saved with one. */
export const bookPage = (item: PayloadPublication) =>
  item.collection === "books" ? item.slug || item.id : undefined;

/** The video id inside a YouTube watch/embed/short/youtu.be URL. */
function youtubeId(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  return match?.[1];
}

/**
 * Poster image for a YouTube URL, derived from the video id.
 *
 * Audiovisual items are links rather than uploads, so they have no file to
 * rasterise a preview from and would otherwise render as a bare document icon.
 *
 * `maxresdefault` is deliberate: YouTube's `hqdefault` is a 4:3 canvas with the
 * 16:9 frame letterboxed inside it, so cards built from it carry black bars
 * along the top and bottom. The `maxres`/`mq` variants are the true frame with
 * no padding. `maxresdefault` is absent for videos never uploaded in HD, hence
 * the fallback below.
 */
export function youtubeThumbnail(url: string | undefined): string {
  const id = youtubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/maxresdefault.jpg` : "";
}

/** Always-present, letterbox-free fallback for when `maxresdefault` 404s. */
export function youtubeThumbnailFallback(url: string | undefined): string {
  const id = youtubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/mqdefault.jpg` : "";
}

/**
 * Embed URL for a YouTube video, so a card can play it inline instead of
 * only linking away to youtube.com. youtube-nocookie.com is the
 * privacy-enhanced embed host YouTube itself recommends for this: no
 * tracking cookie until the viewer actually presses play.
 */
export function youtubeEmbedUrl(url: string | undefined): string {
  const id = youtubeId(url);
  return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : "";
}

/**
 * Whether a publication's external link is a YouTube video, as opposed to
 * some other external destination (a journal page, a DOI) that a Paper or
 * Report might also carry in the same `link` field. Cards use this to decide
 * whether a landscape, thumbnail-shaped well makes sense — it wouldn't for a
 * link that isn't a video.
 */
export function isYoutubeLink(url: string | undefined): boolean {
  return youtubeId(url) !== undefined;
}

/** Same again for the Information menu: one collection per page. */
type InformationCollection = "reading-lists" | "databases";

type PayloadInformationItem = {
  id: string;
  title: string;
  titleAr?: string;
  description?: unknown;
  descriptionAr?: unknown;
  link?: string;
  /** Only set when the Arabic destination differs from `link`. */
  linkAr?: string;
  file?: PayloadMedia;
  /** Only set when the Arabic file is a different document from `file` — see resolveAttachment. */
  fileAr?: PayloadMedia;
};

export type ReadingType =
  | "book"
  | "bookChapter"
  | "article"
  | "report"
  | "document"
  | "thesis"
  | "video"
  | "website"
  | "other";

/**
 * One reading or document in a Readings and Documents subject: a source that
 * supports the subject, without an annotation. `otherVersion` is the same
 * source in the other language (an Arabic translation of an English
 * declaration, say), which readers of that language are shown first.
 */
export type PayloadReading = {
  id: string;
  itemType: ReadingType;
  language: "en" | "ar" | "other";
  title: string;
  authors?: { name: string }[];
  /** The publisher, journal, website or organisation it is from. */
  source?: string;
  year?: string;
  link?: string;
  file?: PayloadMedia;
  note?: string;
  /** The note in Arabic; either may be missing. */
  noteAr?: string;
  otherVersion?: { title?: string; link?: string; file?: PayloadMedia };
  keywords?: (PayloadKeyword | string)[];
};

/**
 * One subject: an annotated bibliography under Information → Databases, or a
 * list of readings under Information → Readings and Documents.
 */
export type PayloadDatabase = {
  id: string;
  /** End of the database's URL, generated from the English title in the admin. */
  slug?: string;
  title: string;
  titleAr?: string;
  description?: unknown;
  descriptionAr?: unknown;
};

/** A Readings and Documents subject -- shaped exactly like a database. */
type PayloadReadingList = PayloadDatabase;

/** A tag from the shared Keywords collection -- may exist in one language only. */
export type PayloadKeyword = {
  id: string;
  name?: string;
  nameAr?: string;
};

export type BibliographyEntryType =
  | "book"
  | "bookChapter"
  | "journalArticle"
  | "otherArticle"
  | "report"
  | "thesis"
  | "website"
  | "other";

/**
 * One source in a database. Its citation is in the source's own language
 * (`language`), not translated; its annotation, the team's own words, may come
 * in English, Arabic or both -- see the Bibliography collection in the backend.
 */
export type PayloadBibliographyEntry = {
  id: string;
  entryType: BibliographyEntryType;
  language: "en" | "ar" | "other";
  isTranslation?: boolean;
  title: string;
  authors?: { name: string }[];
  /** The book a chapter is in, or the journal or website an article is in. */
  containerTitle?: string;
  editors?: { name: string }[];
  year?: string;
  publisher?: string;
  city?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  edition?: string;
  reportType?: string;
  url?: string;
  doi?: string;
  annotation?: string;
  annotationAr?: string;
  keywords?: (PayloadKeyword | string)[];
  access: "citation" | "link" | "upload";
  file?: PayloadMedia;
};

export type PayloadResearchActivity = {
  id: string;
  /** End of the entry's URL, generated from the English title in the admin. */
  slug?: string;
  title: string;
  titleAr?: string;
  content?: unknown;
  contentAr?: unknown;
  image?: PayloadMedia;
  /**
   * Outputs attached to this research area in the admin - organized by type.
   *
   * Payload returns a relationship as the whole document when it can resolve
   * it and as a bare id string when it cannot — which happens when the target
   * was deleted while still selected here. The `| string` is not theoretical:
   * "Protecting Workers Dignity" currently holds one brochure id whose
   * document no longer exists. Read these through `populated()` rather than
   * indexing into them directly.
   */
  relatedBooks?: (PayloadPublication | string)[];
  relatedPapers?: (PayloadPublication | string)[];
  relatedReports?: (PayloadPublication | string)[];
  relatedBrochures?: (PayloadPublication | string)[];
  relatedTheses?: (PayloadPublication | string)[];
  relatedAudiovisual?: (PayloadPublication | string)[];
  relatedPosters?: (PayloadPublication | string)[];
  relatedClippings?: (PayloadClipping | string)[];
  relatedPhotos?: (PayloadPhoto | string)[];
  relatedForums?: (PayloadActivity | string)[];
  /** People picked from the Working Group, shown last under Outputs in the order picked -- see WorkingGroupList. */
  team?: (PayloadParticipant | string)[];
};

/**
 * The documents in a relationship field, with unresolved ids dropped.
 *
 * Payload leaves a relationship as a bare id string when the document behind
 * it is gone, so a caller that trusts the array shape renders an empty card
 * (or throws) for every dangling reference. Everything reading a `related*`
 * field goes through here, which also keeps the counts on the research index
 * honest — they used to include ids that the detail page could not display.
 */
export function populated<T>(items: (T | string)[] | undefined): T[] {
  if (!items) return [];
  return items.filter((item): item is T => typeof item === "object" && item !== null);
}

/**
 * A title or short text in the reader's language: its plain text, for alt
 * text, labels and search, and the editor's bold and italic, for showing it
 * (see FormattedText). Arabic falls back to English when it was left blank,
 * as the plain titles always have; `fallback: false` for a field that shows
 * nothing instead.
 *
 * The admin keeps the formatting beside each plain field, in `<field>Rich`
 * and `<field>RichAr` -- see formattedText.ts in the backend.
 */
export type Formatted = { text: string; rich?: unknown };

export function formatted(
  doc: object | null | undefined,
  field: string,
  isArabic: boolean,
  { fallback = true }: { fallback?: boolean } = {},
): Formatted {
  const values = (doc ?? {}) as Record<string, unknown>;
  const plain = (name: string) => {
    const value = values[name];
    return typeof value === "string" ? value : "";
  };
  if (isArabic && (plain(`${field}Ar`).trim() || !fallback)) {
    return { text: plain(`${field}Ar`), rich: values[`${field}RichAr`] };
  }
  return { text: plain(field), rich: values[`${field}Rich`] };
}

/** A standalone page — its heading and its prose. */
export type PayloadPage = {
  id: string;
  title?: string;
  titleAr?: string;
  body?: unknown;
  bodyAr?: unknown;
};

/**
 * All fields on the Site Settings global -- every EN key has a matching key+Ar,
 * plus `featuredParticipants`: the up-to-3 people an editor picked to show in
 * the homepage "Meet the Participants" row (see TeamSection in routes/index.tsx).
 * A dangling reference (the participant was deleted, or is unpublished and this
 * request is anonymous) comes back as a bare id string -- read it through `populated()`.
 */
/** Site Settings' wording: menu labels, homepage headings, footer, UI labels. */
export type PayloadSiteSettings = Record<string, unknown>;

/** What the editors picked for the homepage, in Site Settings -> Homepage. */
type PayloadHomepage = {
  homeNewsCarousel?: (PayloadNews | string)[];
  homeNewsHeadlines?: (PayloadNews | string)[];
  homePublications?: { relationTo: PublicationCollection; value: PayloadPublication | string }[];
  featuredParticipants?: (PayloadParticipant | string)[];
};

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Extract paragraph strings from a Payload field that holds prose.
 *
 * Every prose field is Lexical richText, but this also accepts a plain
 * string (split on blank lines) for anything read before it was one --
 * cheaper than chasing down every caller to confirm none still can be.
 */
export function extractText(lexical: unknown): string[] {
  if (typeof lexical === "string") {
    return lexical
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
  }
  if (!lexical || typeof lexical !== "object") return [];
  const root = (lexical as Record<string, unknown>).root as Record<string, unknown> | undefined;
  if (!root) return [];

  const paragraphs: string[] = [];

  function walk(node: Record<string, unknown>): string {
    if (node.type === "text") return (node.text as string) ?? "";
    const children = node.children as Record<string, unknown>[] | undefined;
    if (children) {
      const text = children.map(walk).join("");
      if (node.type === "paragraph" && text.trim()) {
        paragraphs.push(text);
        return "";
      }
      return text;
    }
    return "";
  }

  const children = (root as Record<string, unknown>).children as
    Record<string, unknown>[] | undefined;
  if (children) children.forEach(walk);

  return paragraphs;
}

/**
 * True when a prose field holds something worth rendering -- used to decide
 * whether to show a write-up, an "untranslated" notice, or nothing. Handles
 * a plain string for the same reason `extractText` does.
 */
export function hasProse(value: unknown): boolean {
  if (typeof value === "string") return value.trim().length > 0;
  if (!value || typeof value !== "object") return false;
  const root = (value as Record<string, unknown>).root as Record<string, unknown> | undefined;
  const children = root?.children;
  if (!Array.isArray(children) || children.length === 0) return false;
  return JSON.stringify(children).includes('"text"');
}

/**
 * The bullet points in a Lexical field, as plain strings.
 *
 * `extractText` above deliberately returns paragraphs only, so a list — the
 * "avenues" the initiative works through, on the About page — comes back
 * empty from it. Pages that render a list separately from their prose read it
 * through here.
 */
export function extractListItems(lexical: unknown): string[] {
  if (!lexical || typeof lexical !== "object") return [];
  const root = (lexical as Record<string, unknown>).root as Record<string, unknown> | undefined;
  if (!root) return [];

  const items: string[] = [];

  function textOf(node: Record<string, unknown>): string {
    if (node.type === "text") return (node.text as string) ?? "";
    const children = node.children as Record<string, unknown>[] | undefined;
    return children ? children.map(textOf).join("") : "";
  }

  function walk(node: Record<string, unknown>): void {
    if (node.type === "listitem") {
      const text = textOf(node).trim();
      if (text) items.push(text);
      return;
    }
    const children = node.children as Record<string, unknown>[] | undefined;
    if (children) children.forEach(walk);
  }

  walk(root);
  return items;
}

/**
 * Arabic month names, MSA (Modern Standard Arabic) name first and the
 * Levantine/Syriac-derived name second, joined with "/" — the client's
 * requested dual-name format (e.g. "أغسطس/آب"). Indexed 0–11 like
 * `Date#getMonth`.
 */
const ARABIC_DUAL_MONTHS = [
  "يناير/كانون الثاني",
  "فبراير/شباط",
  "مارس/آذار",
  "أبريل/نيسان",
  "مايو/أيار",
  "يونيو/حزيران",
  "يوليو/تموز",
  "أغسطس/آب",
  "سبتمبر/أيلول",
  "أكتوبر/تشرين الأول",
  "نوفمبر/تشرين الثاني",
  "ديسمبر/كانون الأول",
] as const;

export function arabicDualMonthName(monthIndex: number): string {
  return ARABIC_DUAL_MONTHS[monthIndex] ?? "";
}

/**
 * Human-readable size for a download button's tooltip, e.g. "2.4 MB". Payload
 * records every upload's size in bytes on its Media doc (see
 * `PayloadMedia.filesize`); this is the one unit conversion needed to show it.
 */
export function formatFileSize(bytes: number | undefined): string | undefined {
  if (!bytes || bytes <= 0) return undefined;
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unitIndex]}`;
}

/**
 * Format an ISO date string for display.
 *
 * `numberingSystem: "latn"` on the Arabic branch: ar-EG's default digit
 * shapes are Arabic-Indic (١٢٣٤), which the client asked to have replaced
 * with the Western digits (1234) already used everywhere else on the site.
 * The month name uses the dual MSA/Levantine format (`ARABIC_DUAL_MONTHS`)
 * instead of ar-EG's single-name default.
 */
export function formatDate(iso: string, locale: "en" | "ar"): string {
  if (!iso) return "";
  try {
    const date = new Date(iso);
    if (locale === "ar") {
      const day = date.toLocaleDateString("ar-EG", { day: "numeric", numberingSystem: "latn" });
      const year = date.toLocaleDateString("ar-EG", { year: "numeric", numberingSystem: "latn" });
      return `${day} ${arabicDualMonthName(date.getMonth())} ${year}`;
    }
    return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
}

/**
 * Picks which side of a bilingual file/link pair to show for the active
 * language.
 *
 * A value with no Arabic counterpart is shown regardless of language —
 * `fileAr`/`linkAr` are new fields, so every attachment uploaded before they
 * existed (and most uploaded since, for editors who don't need a distinct
 * Arabic copy) has only the plain field filled in. Treating that as "missing"
 * for an Arabic reader would flip every attachment on the site to "not
 * available" the moment this shipped. An Arabic-only value (the plain field
 * empty, its `Ar` counterpart filled) is unambiguous — that combination could
 * not exist before this field did — so an English reader sees the fallback
 * notice instead of nothing.
 */
export function resolveAttachment<T>(
  value: T | undefined,
  valueAr: T | undefined,
  isArabic: boolean,
): { value: T | undefined; missing: boolean } {
  // `||`, not `??`: callers commonly pass `""` rather than `undefined` for an
  // absent media URL (see mediaUrl), and an empty string must fall through
  // the same as a missing value would.
  if (isArabic) return { value: valueAr || value, missing: false };
  if (value) return { value, missing: false };
  return { value: undefined, missing: !!valueAr };
}

/** Resolve a media URL to an absolute URL. */
/**
 * The public URL for an upload, with the record's own timestamp on the end.
 *
 * Uploads are served from raw.githubusercontent.com, which sends
 * Cache-Control: max-age=300 -- and cropping an image in the admin rewrites
 * the file under the same name. Same URL, cached bytes: the crop appeared to
 * do nothing. The timestamp changes whenever the record does, so a cropped or
 * replaced file arrives as a URL nothing has cached yet.
 */
export function mediaUrl(media: PayloadMedia | undefined): string {
  return versionedUrl(media?.url, media?.updatedAt);
}

function versionedUrl(url: string | null | undefined, updatedAt: string | undefined): string {
  if (!url) return "";
  const base = url.startsWith("http") ? url : `${PAYLOAD_URL}${url}`;
  if (!updatedAt) return base;
  const version = Date.parse(updatedAt);
  if (Number.isNaN(version)) return base;
  return `${base}${base.includes("?") ? "&" : "?"}v=${version}`;
}

/**
 * An <img srcset> listing an image's smaller WebP copies alongside the
 * original, so the browser downloads the smallest one that is still sharp at
 * the size it is shown (high-DPI screens included) instead of always the
 * original -- some of which are 5 MB PNGs filling a 350px card.
 *
 * The copies are made by Payload (dignity-backend/src/lib/imageSizes.ts).
 * Undefined when there are none -- PDFs, SVGs, an image smaller than every
 * copy -- and the <img> just uses its src as before. Pair it with a `sizes`
 * attribute saying roughly how wide the image is shown; without one the
 * browser assumes the full window width and over-fetches.
 */
export function mediaSrcSet(media: PayloadMedia | undefined): string | undefined {
  if (!media?.sizes) return undefined;
  const candidates = Object.values(media.sizes)
    .filter((size): size is PayloadImageSize & { url: string; width: number } =>
      Boolean(size?.url && size.width),
    )
    .map((size) => `${versionedUrl(size.url, media.updatedAt)} ${size.width}w`);
  if (candidates.length === 0) return undefined;
  // The original stays in the list, so the largest displays can still use it.
  if (media.url && media.width) candidates.push(`${mediaUrl(media)} ${media.width}w`);
  return candidates.join(", ");
}

/**
 * Opens an uploaded file in a new tab so it previews instead of downloading.
 *
 * Uploads are served straight from raw.githubusercontent.com (see mediaUrl
 * above), which is a GitHub security measure this project's own server has
 * no control over: it answers PDF requests with `Content-Type:
 * application/octet-stream` plus `X-Content-Type-Options: nosniff` no matter
 * what the file actually is, which forces a download no matter how the link
 * to it is written. Fetching the bytes ourselves and re-wrapping them in a
 * Blob carrying the *real* mime type (already known from what Payload
 * recorded at upload time) gives the browser what it needs to render the
 * file inline instead.
 *
 * The tab has to be opened synchronously, before the fetch, or popup
 * blockers treat it as an unrequested popup; its location is filled in once
 * the blob is ready. `tab.opener` is cleared for the same reason a manual
 * `rel="noopener"` would be: the new tab still shows attacker-uploadable
 * content, so it shouldn't keep a handle back to this page.
 */
export function openFileInNewTab(url: string, mimeType?: string): void {
  if (!url) return;
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;

  fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`Fetching file returned ${res.status}`);
      return res.blob();
    })
    .then((rawBlob) => {
      const blob = mimeType ? new Blob([rawBlob], { type: mimeType }) : rawBlob;
      if (tab) tab.location.href = URL.createObjectURL(blob);
    })
    .catch(() => {
      // Falls back to the raw (possibly downloading) URL rather than leaving
      // the visitor staring at a blank tab.
      if (tab) tab.location.href = url;
    });
}

// ── Core fetch ─────────────────────────────────────────────────────────────

/**
 * Trims documents that arrive *nested* inside another one (Payload's
 * `populate` option -- it never touches the top-level documents asked for).
 *
 * Research lines and Forums/Publications link to each other in both
 * directions, so every extra level of depth walked the loop again: a forum
 * pulled in its Idea Factory line, which pulled in all of that line's forums,
 * each with its full write-up. Idea Factory came back at 1.7 MB after ~45
 * seconds, Research at 930 KB, and a Brochures listing spent 355 KB of its
 * 371 KB on research lines it only shows the names of.
 *
 * A nested line needs no more than its name and slug (the publication filter
 * chips are all that read one), and a nested forum, publication, photo or
 * clipping never reads its own back-links -- so those are left out. Measured
 * on the live API: Idea Factory 1.7 MB -> 124 KB, Brochures 13 s -> 1 s,
 * Posters 11 s -> 0.9 s, Research 930 KB -> 108 KB.
 */
const LINE_COLLECTIONS = ["research", "idea-factory", "task-force-ai", "windsor-birzeit"];
const BACKLINK_FIELDS = [
  "researchLines",
  "taskForceAILines",
  "ideaFactoryLines",
  "windsorBirzeitLines",
];
const LINKED_COLLECTIONS = [
  "forums",
  "books",
  "papers",
  "reports",
  "brochures",
  "theses",
  "audiovisual",
  "posters",
  "photos",
  "clippings",
];
const NESTED_POPULATE: Record<string, string> = Object.fromEntries([
  ...LINE_COLLECTIONS.flatMap((line) =>
    ["title", "titleAr", "slug"].map((field) => [`populate[${line}][${field}]`, "true"]),
  ),
  ...LINKED_COLLECTIONS.flatMap((collection) =>
    BACKLINK_FIELDS.map((field) => [`populate[${collection}][${field}]`, "false"]),
  ),
]);

/**
 * The site and the admin share an origin, so the browser would otherwise send
 * an editor's payload-token cookie with every request -- and Payload lets a
 * logged-in user read drafts, so an unpublished item stayed on the site for
 * whoever had just unpublished it. Omitting credentials makes every request
 * anonymous: editors see exactly what visitors see.
 */
const PUBLIC_REQUEST: RequestInit = {
  credentials: "omit",
  headers: { "Content-Type": "application/json" },
};

/**
 * How long a request may take before the last good copy is used instead. Pages
 * are rendered on the server only once their content has arrived, so a hung
 * backend would otherwise hold the whole page up.
 */
const REQUEST_TIMEOUT_MS = 5000;

/**
 * The last successful answer to every request, by address. Pages are rendered
 * from whatever Payload holds at the moment of the request, so this is never
 * what a visitor normally sees -- it is the fallback for when Payload is down
 * or slow, and it follows every edit made in the admin because it is replaced
 * by each successful answer. On the server it lives as long as the website's
 * process and is shared by every visitor; in the browser, as long as the tab.
 */
const lastGood = new Map<string, unknown>();

/** GET a Payload API path as JSON, or its last good answer, or undefined. */
async function getJson<T>(path: string): Promise<T | undefined> {
  try {
    const res = await fetch(`${PAYLOAD_URL}/api/${path}`, {
      ...PUBLIC_REQUEST,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = (await res.json()) as T;
    lastGood.set(path, data);
    return data;
  } catch {
    return lastGood.get(path) as T | undefined;
  }
}

async function fetchCollection<T>(slug: string, extra: Record<string, string> = {}): Promise<T[]> {
  const params = new URLSearchParams({ depth: "1", limit: "100", ...NESTED_POPULATE, ...extra });
  const data = await getJson<{ docs?: T[] }>(`${slug}?${params}`);
  return data?.docs ?? [];
}

// ── Public fetch functions ─────────────────────────────────────────────────

/**
 * Newest first, by the entry's own date field.
 *
 * Without this Payload falls back to its own default ordering, which keyed off
 * createdAt — so a feed showed whatever was typed into the admin most recently
 * rather than the most recent entry, and the visible dates came out scrambled
 * (the news list ran 2022, 2022, 2023 top to bottom). Every collection with a
 * date field is ordered this way so the homepage feeds and the listing pages
 * agree with each other.
 */
const NEWEST_FIRST = { sort: "-date" };

export const fetchNews = () => fetchCollection<PayloadNews>("news", NEWEST_FIRST);

/**
 * Everything shown on Activities -> Forums, newest first: every seminar,
 * roundtable, workshop, and conference the Dignity initiative has run.
 * Seminars, Conferences, and Meetings used to be three separate Payload
 * collections; they were merged into this one, so this is now a single
 * fetch rather than three stitched together. A document's forumType says which of the four types it's filed
 * under; the handful migrated in from the old Meetings collection without
 * one yet still come back (for the "All" tab) rather than disappearing --
 * see the `forumType` field on the Forums collection.
 *
 * depth 2 rather than the shared default of 1: an entry's extra images (from
 * the old Meetings collection) are uploads nested inside the `gallery`
 * array, a hop further in than the featured image, so they need the extra
 * level to arrive as media objects with a url rather than as bare ids.
 */
export const fetchForums = () =>
  fetchCollection<PayloadActivity>("forums", { ...NEWEST_FIRST, depth: "2" });

/**
 * Research areas, shown under Activities → Research.
 *
 * depth: 3 is what it takes to reach a preview image. The chain is research →
 * relatedBrochures (1) → file (2) → thumbnail (3), and Payload stops resolving
 * exactly at the depth it is given: at 2 the thumbnail came back as a bare id,
 * so `mediaUrl` had nothing to read and every PDF-backed output fell through
 * to the generic file placeholder.
 */
const RESEARCH_DEPTH = "3";

/**
 * Every research area, for the Research listing and site search. depth 1, not
 * RESEARCH_DEPTH: neither shows an output's preview image -- the listing reads
 * each area's own image and counts its outputs, search reads titles and
 * write-ups -- and the two extra levels made this the slowest call on the site.
 */
export const fetchResearch = () =>
  fetchCollection<PayloadResearchActivity>("research", { depth: "1" });

/** One research area by its slug, for its own page. Undefined if no match. */
export async function fetchResearchBySlug(
  slug: string,
): Promise<PayloadResearchActivity | undefined> {
  const docs = await fetchCollection<PayloadResearchActivity>("research", {
    "where[slug][equals]": slug,
    depth: RESEARCH_DEPTH,
    limit: "1",
  });
  return docs[0];
}

/**
 * The one document in an activity line's own collection (its slug is the
 * collection slug -- see ActivityLines.ts). Same depth as Research, for the
 * same reason: its related* fields reach into publications' file thumbnails.
 */
export async function fetchActivityLine(
  line: ActivityLine,
): Promise<PayloadActivityLine | undefined> {
  const docs = await fetchCollection<PayloadActivityLine>(line, {
    depth: RESEARCH_DEPTH,
    limit: "1",
  });
  return docs[0];
}

export const fetchPhotos = () =>
  // depth 2 so a tagged person's own photo comes back as a full Media object
  // for their profile card, not a bare id.
  fetchCollection<PayloadPhoto>("photos", { ...NEWEST_FIRST, depth: "2" });

export const fetchClippings = () =>
  // depth: 2 so item.image.thumbnail (the auto-generated PDF preview) resolves
  // to a full Media object, not just an id string.
  fetchCollection<PayloadClipping>("clippings", { depth: "2", ...NEWEST_FIRST });

export const fetchStickers = () => fetchCollection<PayloadSticker>("stickers", NEWEST_FIRST);

// In the order editors drag them into in the admin's Working Group list.
export const fetchParticipants = () =>
  fetchCollection<PayloadParticipant>("participants", { sort: "_order" });

/** One person with a full page, by its address. Undefined if there is none. */
export async function fetchParticipantPage(slug: string): Promise<PayloadParticipant | undefined> {
  const [person] = await fetchCollection<PayloadParticipant>("participants", {
    "where[slug][equals]": slug,
    "where[hasFullPage][equals]": "true",
    limit: "1",
  });
  return person;
}

const PUBLICATION_COLLECTIONS: PublicationCollection[] = [
  "books",
  "papers",
  "reports",
  "brochures",
  "theses",
  "audiovisual",
  "posters",
];

type Contributions = {
  publications: PayloadPublication[];
  forums: PayloadActivity[];
  photos: PayloadPhoto[];
};

/**
 * Everything on this website that credits a person -- the publications naming
 * them as author or speaker, the forums they took part in, the photos they're
 * tagged in -- for their full page, less whatever their entry hides from it.
 * depth 2 for the same previews the listing pages show.
 */
export async function fetchContributions(person: PayloadParticipant): Promise<Contributions> {
  const hidden = new Set(
    (person.hiddenFromPage ?? []).map((pick) =>
      typeof pick.value === "string" ? pick.value : pick.value?.id,
    ),
  );
  const shown = <T extends { id: string }>(items: T[]) => items.filter((i) => !hidden.has(i.id));
  const [publications, forums, photos] = await Promise.all([
    Promise.all(
      PUBLICATION_COLLECTIONS.map(async (collection) =>
        tagged(
          await fetchCollection<PayloadPublication>(collection, {
            "where[or][0][authorParticipants][equals]": person.id,
            "where[or][1][speakerParticipants][equals]": person.id,
            depth: "2",
            ...NEWEST_FIRST,
          }),
          collection,
        ),
      ),
    ),
    fetchCollection<PayloadActivity>("forums", {
      "where[participants][equals]": person.id,
      depth: "2",
      ...NEWEST_FIRST,
    }),
    fetchCollection<PayloadPhoto>("photos", {
      "where[taggedParticipants][equals]": person.id,
      depth: "2",
      ...NEWEST_FIRST,
    }),
  ]);
  return {
    publications: shown(publications.flat()),
    forums: shown(forums),
    photos: shown(photos),
  };
}

/** Everything in one of the publication collections, newest first. */
export const fetchPublications = async (collection: PublicationCollection) =>
  // depth: 2 so item.image.thumbnail (the auto-generated PDF preview) resolves
  // to a full Media object, not just an id string.
  tagged(
    await fetchCollection<PayloadPublication>(collection, { depth: "2", ...NEWEST_FIRST }),
    collection,
  );

/** One book for its own page, by its address or its id (see bookPage). */
export const fetchBook = async (slugOrId: string) => {
  const book = await fetchBySlugOrId<PayloadPublication>("books", slugOrId, "2");
  return book && tagged([book], "books")[0];
};

export const fetchInformation = (collection: InformationCollection) =>
  fetchCollection<PayloadInformationItem>(collection, { joins: "false" });

/**
 * One document by the end of its address, falling back to its id for one saved
 * before the collection had slugs (the first databases and readings were).
 */
async function fetchBySlugOrId<T>(
  collection: string,
  slugOrId: string,
  depth: string,
): Promise<T | undefined> {
  for (const field of ["slug", "id"]) {
    const [match] = await fetchCollection<T>(collection, {
      [`where[${field}][equals]`]: slugOrId,
      depth,
      limit: "1",
      // A database carries its spreadsheet imports as a join field for the
      // admin; the site has no use for them, so it skips them here.
      joins: "false",
    });
    if (match) return match;
  }
  return undefined;
}

export const fetchReadingLists = () =>
  fetchCollection<PayloadReadingList>("reading-lists", {
    depth: "0",
    sort: "title",
    joins: "false",
  });

/** One Readings and Documents subject by the end of its address. */
export const fetchReadingList = (slugOrId: string) =>
  fetchBySlugOrId<PayloadReadingList>("reading-lists", slugOrId, "0");

/**
 * Every published reading in one subject, at once -- filtered in the browser,
 * like a database's entries. depth 1 brings keywords and files as objects.
 */
export const fetchReadingItems = (subjectId: string) =>
  fetchCollection<PayloadReading>("readings", {
    "where[subject][equals]": subjectId,
    depth: "1",
    pagination: "false",
    sort: "title",
  });

export const fetchDatabases = () =>
  fetchCollection<PayloadDatabase>("databases", { depth: "0", sort: "title", joins: "false" });

/**
 * One database by the end of its address (see fetchBySlugOrId).
 */
export const fetchDatabase = (slugOrId: string) =>
  fetchBySlugOrId<PayloadDatabase>("databases", slugOrId, "0");

/**
 * Every published entry in one database, at once -- the filters on its page
 * run in the browser, and a few hundred citations is a small download. depth 1
 * brings each entry's keywords and file as objects rather than ids.
 */
export const fetchBibliographyEntries = (databaseId: string) =>
  fetchCollection<PayloadBibliographyEntry>("bibliography-entries", {
    "where[database][equals]": databaseId,
    depth: "1",
    pagination: "false",
    sort: "title",
  });

/** How many published items each subject holds, by subject id. */
async function countBySubject(collection: string, field: string): Promise<Record<string, number>> {
  const items = await fetchCollection<Record<string, string | undefined>>(collection, {
    depth: "0",
    pagination: "false",
    [`select[${field}]`]: "true",
  });
  const counts: Record<string, number> = {};
  for (const item of items) {
    const subject = item[field];
    if (subject) counts[subject] = (counts[subject] ?? 0) + 1;
  }
  return counts;
}

export const fetchBibliographyCounts = () => countBySubject("bibliography-entries", "database");
export const fetchReadingCounts = () => countBySubject("readings", "subject");

/**
 * The two standalone pages under About — the initiative's own page and
 * Partners. Each is a collection holding a single document, so the first one
 * is the page. Undefined if the backend is unreachable or nothing is published,
 * which leaves the calling page on its built-in copy.
 */
async function fetchSinglePage(collection: string): Promise<PayloadPage | undefined> {
  const docs = await fetchCollection<PayloadPage>(collection, { limit: "1", depth: "0" });
  return docs[0];
}

export const fetchAboutInitiative = () => fetchSinglePage("about-initiative");

/** The Disclaimer and Privacy Policy pages, linked from the footer. */
export const fetchDisclaimer = () => fetchSinglePage("disclaimer");
export const fetchPrivacyPolicy = () => fetchSinglePage("privacy-policy");

/**
 * The partner institutions, shown on About -> Partners.
 *
 * The collection's slug is `partner-items` while the admin calls it Partners:
 * a slug names the MongoDB collection behind it, and the one called `partners`
 * holds the page's retired prose document, not the institutions. See
 * Partners.ts in the backend, which explains why it cannot be renamed without
 * moving documents first.
 *
 * depth: 1 reaches each partner's logo. There is nothing below it to resolve --
 * a logo is an image, so it carries no PDF thumbnail of its own.
 */
export const fetchPartners = () => fetchCollection<PayloadPartner>("partner-items", { depth: "1" });

/**
 * Fetch the Site Settings global's wording (nav labels, homepage headings,
 * footer, small UI labels), loaded on every page. Returns null if unreachable.
 * depth 0: the homepage's picks are fetched on their own by fetchHomepage.
 */
export async function fetchSiteSettings(): Promise<PayloadSiteSettings | null> {
  return (await getJson<PayloadSiteSettings>("globals/site-settings?depth=0")) ?? null;
}

const HOMEPAGE_PICKS = [
  "homeNewsCarousel",
  "homeNewsHeadlines",
  "homePublications",
  "featuredParticipants",
];

/**
 * The news, publications and participants picked for the homepage in Site
 * Settings, in the order picked. depth 3 reaches a publication's preview: site
 * settings -> publication (1) -> file (2) -> its PDF thumbnail (3). Anything
 * unpublished since it was picked comes back as a bare id, which populated()
 * drops.
 */
export async function fetchHomepage(): Promise<PayloadHomepage | null> {
  const select = HOMEPAGE_PICKS.map((field) => `select[${field}]=true`).join("&");
  return (await getJson<PayloadHomepage>(`globals/site-settings?depth=3&${select}`)) ?? null;
}

/** A page whose heading and introduction are edited at the top of its list. */
export type PageTextGlobal = "databases-page" | "readings-page" | "working-group-page";

type PayloadPageText = {
  title?: string | null;
  titleAr?: string | null;
  intro?: string | null;
  introAr?: string | null;
};

/**
 * The heading and introduction of a page listing things (Databases, Readings
 * and Documents, the Working Group), edited at the top of that list in the
 * CMS. Returns null if unreachable, and every field may be empty -- the page
 * falls back to its own built-in wording.
 */
export async function fetchPageText(global: PageTextGlobal): Promise<PayloadPageText | null> {
  return (await getJson<PayloadPageText>(`globals/${global}?depth=0`)) ?? null;
}

type SubscribeToMailingListInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

/**
 * Submits the footer's "Subscribe" form to the Recipients collection.
 *
 * Saving the entry is what actually matters -- the CMS backend notifies
 * Dignity@birzeit.edu on its own (see dignity-backend's Recipients
 * afterChange hook) once the record is created. Throws on failure so the
 * form can show an error instead of a false "subscribed" message.
 */
export async function subscribeToMailingList(input: SubscribeToMailingListInput): Promise<void> {
  const res = await fetch(`${PAYLOAD_URL}/api/recipients`, {
    ...PUBLIC_REQUEST,
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`Subscribing returned ${res.status}`);
}

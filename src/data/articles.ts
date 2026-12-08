import type { CSSProperties } from "react";
import type { Language } from "@/contexts/LanguageContext";
import {
  extractText,
  formatDate,
  formatted,
  mediaSrcSet,
  mediaUrl,
  type Formatted,
  type PayloadNews,
} from "@/lib/payload";

/** The languages an article carries. Mirrors the site's active language set. */
export type ArticleLang = Language;

export type Article = {
  id: string;
  image: string;
  /** Smaller copies of `image` for an <img srcset> -- see mediaSrcSet. */
  imageSrcSet?: string;
  /** Where the cover sits in a cropped frame, as the editor placed it -- see coverStyle. */
  imageStyle?: CSSProperties;
  date: Record<ArticleLang, string>;
  title: Record<ArticleLang, string>;
  excerpt: Record<ArticleLang, string>;
  /** The same two with the editor's bold and italic -- see getFormatted. */
  formatted: Record<"title" | "excerpt", Record<ArticleLang, Formatted>>;
  body: Record<ArticleLang, string[]>;
};

/**
 * The crop an editor chose for a cover image (the Position the Cover Image
 * tool on a news entry in the admin), for an <img> with object-fit: cover.
 *
 * x and y are the point of the picture to keep in view, as % of its width and
 * height: object-position lines that point of the picture up with the same
 * point of the frame, and the zoom scales around it, so the point never
 * moves and the frame is always filled -- any x, y in 0-100 and zoom >= 1
 * shows no empty edge. The admin's previews draw it the same way.
 */
export function coverStyle(frame: PayloadNews["imageFrame"]): CSSProperties | undefined {
  if (!frame) return undefined;
  const pct = (n: unknown) =>
    typeof n === "number" && isFinite(n) ? Math.min(100, Math.max(0, n)) : 50;
  const x = pct(frame.x);
  const y = pct(frame.y);
  const zoom = typeof frame.zoom === "number" && frame.zoom > 1 ? Math.min(frame.zoom, 3) : 1;
  return {
    objectPosition: `${x}% ${y}%`,
    transformOrigin: `${x}% ${y}%`,
    ...(zoom > 1 ? { transform: `scale(${zoom})` } : {}),
  };
}

/** Adapt a Payload news entry to the local Article shape the homepage carousel and the news listing render. */
export function mapPayloadNews(pa: PayloadNews): Article {
  const image = mediaUrl(pa.image) || "";
  return {
    id: pa.id,
    image,
    imageSrcSet: mediaSrcSet(pa.image),
    imageStyle: coverStyle(pa.imageFrame),
    date: { en: formatDate(pa.date, "en"), ar: formatDate(pa.date, "ar") },
    title: { en: pa.title, ar: pa.titleAr ?? pa.title },
    excerpt: { en: pa.excerpt ?? "", ar: pa.excerptAr ?? pa.excerpt ?? "" },
    formatted: {
      title: { en: formatted(pa, "title", false), ar: formatted(pa, "title", true) },
      excerpt: { en: formatted(pa, "excerpt", false), ar: formatted(pa, "excerpt", true) },
    },
    // Each language carries its own body, with no cross-language fallback:
    // an article written up in one language only is announced as untranslated
    // by the card rather than being served in the other language.
    body: {
      en: extractText(pa.content),
      ar: extractText(pa.contentAr),
    },
  };
}

/** A title or summary in the reader's language, with its bold and italic (see FormattedText). */
export function getFormatted(
  article: Article,
  field: "title" | "excerpt",
  lang: ArticleLang,
): Formatted {
  return article.formatted[field][lang];
}

/** Pick the localized field; falls back to English if the translation is blank. */
export function getField(
  article: Article,
  field: "date" | "title" | "excerpt",
  lang: ArticleLang,
): string {
  return article[field][lang] || article[field].en;
}

/** The body in this language. Empty when it has not been translated yet. */
export function getBody(article: Article, lang: ArticleLang): string[] {
  return article.body[lang] ?? [];
}

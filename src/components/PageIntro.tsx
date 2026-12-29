import { RichText } from "./RichText";
import { TranslationNotice } from "./TranslationNotice";
import { useLanguage } from "@/contexts/LanguageContext";
import { hasProse } from "@/lib/payload";
import { Slideshow, type Slide } from "./Slideshow";

/**
 * The top of a Research area's page and of the Task Force on AI / Idea Factory /
 * Windsor-Birzeit pages, which are laid out to match it: the featured image,
 * then the write-up -- or, when there isn't one in the visitor's language, a
 * notice that it is only written in the other one, or that it isn't written
 * yet. Two pages had each carried their own copy.
 */
export function PageIntro({
  title,
  image,
  imageSrcSet,
  slides,
  slidesRatio,
  body,
  untranslated,
}: {
  title: string;
  /** Resolved URL; nothing is shown when empty. */
  image: string;
  /** Smaller copies of `image` -- see mediaSrcSet. */
  imageSrcSet?: string;
  /**
   * Several images to show in turn in the image's place (see Slideshow), at
   * the first one's shape (`slidesRatio`, width over height). Takes the place
   * of `image` when given.
   */
  slides?: Slide[];
  slidesRatio?: number;
  /** The write-up in the visitor's own language. */
  body: unknown;
  /** Written up only in the other language, as opposed to not written at all. */
  untranslated: boolean;
}) {
  const { isArabic } = useLanguage();
  // The write-up sits in the About page's centred column: its max-w-3xl less
  // its side padding, which the page's own wrapper already supplies here.
  const column = " mx-auto max-w-[45rem] lg:max-w-[44rem]";

  return (
    <>
      {slides && slides.length > 0 ? (
        <div
          className="relative mt-8 w-full overflow-hidden rounded-lg bg-secondary"
          style={{ aspectRatio: slidesRatio || 16 / 9, maxHeight: "26rem" }}
        >
          <Slideshow slides={slides} alt={title} sizes="(min-width: 1024px) 1024px, 100vw" />
        </div>
      ) : (
        image && (
          <img
            src={image}
            srcSet={imageSrcSet}
            sizes="(min-width: 1024px) 1024px, 100vw"
            alt={title}
            className="w-full rounded-lg mt-8 object-cover"
            style={{ maxHeight: "26rem" }}
          />
        )
      )}

      {hasProse(body) ? (
        <RichText
          value={body}
          className={
            "mt-8 space-y-5 text-sm text-foreground leading-relaxed opacity-0 animate-[fadeIn_0.8s_ease-in-out_0.3s_forwards]" +
            column
          }
        />
      ) : untranslated ? (
        <TranslationNotice className={"mt-8" + column} />
      ) : (
        <p className={"mt-8 text-sm text-muted-foreground" + column}>
          {isArabic ? "المحتوى قادم قريباً." : "Content coming soon."}
        </p>
      )}
    </>
  );
}

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { useLanguage } from "@/contexts/LanguageContext";

export function PageLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

/**
 * A page top where the featured image fills the screen beneath the header and
 * settles slowly from a slight zoom (a Ken Burns move, see .backdrop-zoom in
 * styles.css), the title set over its darkened lower edge. Used by the Task
 * Force on AI, Idea Factory and Windsor-Birzeit pages in place of PageHero
 * when an editor picks it for the page's image in the admin, where the zoom,
 * the part of the image kept in frame and how dark it gets behind the title
 * are picked too. Everything holds still for visitors who ask for less motion.
 */
const SHADES = {
  light: "from-black/60 via-black/10 to-black/10",
  medium: "from-black/85 via-black/25 to-black/20",
  dark: "from-black/95 via-black/50 to-black/35",
} as const;

const FOCUS = { center: "object-center", top: "object-top", bottom: "object-bottom" } as const;

export function BackdropHero({
  eyebrow,
  eyebrowColor,
  title,
  image,
  imageSrcSet,
  zoom = true,
  focus = "center",
  shade = "medium",
}: {
  eyebrow?: string;
  eyebrowColor?: string;
  title: ReactNode;
  image: string;
  imageSrcSet?: string;
  /** Settle slowly from a slight zoom as the page opens. */
  zoom?: boolean;
  /** The part of the image kept on screen when it is cropped to fit. */
  focus?: keyof typeof FOCUS;
  /** How dark the image gets behind the title. */
  shade?: keyof typeof SHADES;
}) {
  const { isArabic } = useLanguage();
  return (
    <section className="relative isolate flex h-[calc(100svh-6.75rem)] min-h-[480px] max-h-[960px] items-end overflow-hidden bg-primary">
      <img
        src={image}
        srcSet={imageSrcSet}
        sizes="100vw"
        alt=""
        fetchPriority="high"
        className={
          "absolute inset-0 -z-10 h-full w-full object-cover " +
          (FOCUS[focus] ?? FOCUS.center) +
          (zoom ? " backdrop-zoom" : "")
        }
      />
      {/* Darkens towards the bottom, where the title sits, and a touch at the
          top under the header. */}
      <div
        aria-hidden="true"
        className={"absolute inset-0 -z-10 bg-gradient-to-t " + (SHADES[shade] ?? SHADES.medium)}
      />

      <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-14 sm:pb-20">
        {eyebrow && (
          <p
            className={
              "backdrop-rise uppercase tracking-[0.22em] font-semibold mb-3 " +
              (isArabic ? "text-[13px]" : "text-[11px]")
            }
            style={{ color: eyebrowColor ?? "var(--brand-magenta)", animationDelay: "0.15s" }}
          >
            {eyebrow}
          </p>
        )}
        <h1
          className="backdrop-rise font-serif text-4xl sm:text-5xl lg:text-6xl text-white leading-[1.05] tracking-tight whitespace-pre-line max-w-4xl [overflow-wrap:break-word]"
          style={{ animationDelay: "0.3s" }}
        >
          {title}
        </h1>
      </div>

      <ChevronDown
        aria-hidden="true"
        className="backdrop-cue absolute bottom-4 left-1/2 -ml-3 h-6 w-6 text-white/70"
      />
    </section>
  );
}

export function PageHero({
  eyebrow,
  eyebrowColor,
  title,
  description,
}: {
  eyebrow?: string;
  /** Defaults to the site's magenta -- pass a `SECTION_COLORS` value to match the eyebrow to the page's nav group. */
  eyebrowColor?: string;
  title: ReactNode;
  description?: string;
}) {
  const { isArabic } = useLanguage();
  return (
    <section>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4 text-center">
        {eyebrow && (
          <p
            className={
              "uppercase tracking-[0.22em] font-semibold mb-3 " +
              (isArabic ? "text-[13px]" : "text-[11px]")
            }
            style={{ color: eyebrowColor ?? "var(--brand-magenta)" }}
          >
            {eyebrow}
          </p>
        )}
        {/* Matches the description below it: a line break typed into the CMS
            is a line break here. */}
        <h1 className="font-serif text-3xl md:text-4xl text-primary tracking-tight whitespace-pre-line">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-xl mx-auto text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
            {description}
          </p>
        )}
      </div>
    </section>
  );
}

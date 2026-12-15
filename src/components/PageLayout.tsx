import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { useLanguage } from "@/contexts/LanguageContext";
import { Slideshow, type Slide } from "./Slideshow";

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
  slides,
  zoom = true,
  focus = "center",
  shade = "medium",
}: {
  eyebrow?: string;
  eyebrowColor?: string;
  title: ReactNode;
  /** One image, or several shown in turn -- see Slideshow. */
  slides: Slide[];
  /** Settle slowly from a slight zoom as the page opens. */
  zoom?: boolean;
  /** The part of the image kept on screen when it is cropped to fit. */
  focus?: keyof typeof FOCUS;
  /** How dark the image gets behind the title. */
  shade?: keyof typeof SHADES;
}) {
  const { isArabic } = useLanguage();
  // Exactly the screen below the header, whatever height the header has at
  // this width: measured, since a guessed height left a strip of the page
  // showing under the image on screens where the header came out taller. The
  // guess stays as the first paint's, before the page has been measured.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      el.style.setProperty("--hero-top", `${Math.round(top)}px`);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <section
      ref={ref}
      className="relative isolate flex h-[calc(100svh-var(--hero-top,6.75rem))] min-h-[480px] items-end overflow-hidden bg-primary"
    >
      <div className="absolute inset-0 -z-10">
        <Slideshow
          slides={slides}
          sizes="100vw"
          zoom={zoom}
          priority
          imgClassName={FOCUS[focus] ?? FOCUS.center}
        />
      </div>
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

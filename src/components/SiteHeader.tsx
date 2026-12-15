import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import logo from "@/assets/dignity-logo.png";
import { type Language, type TranslationKey, useLanguage } from "@/contexts/LanguageContext";
import { SECTION_COLORS } from "@/lib/sectionColors";
import { usePageShown } from "@/lib/hiddenPages";

/** A top-level nav entry, either a direct link or a single dropdown of links. */
type Item = {
  labelKey: TranslationKey;
  to?: string;
  children?: Leaf[];
  /** Hover color for this item, matching its section's PageHero eyebrows. */
  color?: string;
};
type Leaf = { labelKey: TranslationKey; to: string };

const NAV: Item[] = [
  {
    labelKey: "about",
    to: "/about",
    color: SECTION_COLORS.about,
    children: [
      { labelKey: "about.participants", to: "/about/participants" },
      { labelKey: "media.news", to: "/media/news" },
      { labelKey: "media.photos", to: "/media/photos" },
      { labelKey: "media.clippings", to: "/media/clippings" },
      { labelKey: "about.partners", to: "/about/partners" },
    ],
  },
  {
    labelKey: "activities",
    to: "/activities",
    color: SECTION_COLORS.activities,
    children: [
      { labelKey: "activities.research", to: "/projects/research" },
      { labelKey: "activities.forums", to: "/activities/forums" },
      { labelKey: "activities.windsor", to: "/activities/windsor-birzeit" },
      { labelKey: "activities.ideaFactory", to: "/activities/idea-factory" },
      { labelKey: "activities.taskForceAI", to: "/activities/task-force-ai" },
    ],
  },
  {
    labelKey: "publications",
    to: "/publications",
    color: SECTION_COLORS.publications,
    children: [
      { labelKey: "publications.books", to: "/publications/books" },
      { labelKey: "publications.papers", to: "/publications/papers" },
      { labelKey: "publications.reports", to: "/publications/reports" },
      { labelKey: "publications.brochures", to: "/publications/brochures" },
      { labelKey: "publications.theses", to: "/publications/theses" },
      { labelKey: "publications.audiovisual", to: "/publications/audiovisual" },
      { labelKey: "publications.posters", to: "/publications/posters" },
      { labelKey: "publications.stickers", to: "/publications/stickers" },
    ],
  },
  {
    labelKey: "information",
    to: "/information",
    color: SECTION_COLORS.information,
    children: [
      { labelKey: "information.readings", to: "/information/readings" },
      { labelKey: "information.databases", to: "/information/databases" },
    ],
  },
];

/** The menu less any page switched off in Site Settings -- see hiddenPages. */
function useNav(): Item[] {
  const shown = usePageShown();
  return NAV.map((item) =>
    item.children ? { ...item, children: item.children.filter((c) => shown(c.to)) } : item,
  );
}

const LANG_OPTIONS: { code: Language; label: string; ariaLabel: string }[] = [
  { code: "en", label: "EN", ariaLabel: "English" },
  { code: "ar", label: "ع", ariaLabel: "العربية" },
];

/** The icon in the actions cluster. Owns no state — the panel below does. */
function SearchToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      aria-label={open ? "Close search" : "Open search"}
      aria-expanded={open}
      aria-controls="site-search-panel"
      className="p-2 text-muted-foreground hover:text-accent transition-colors"
    >
      {open ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
    </button>
  );
}

/**
 * The search field, in its own strip beneath the header row.
 *
 * It used to be absolutely positioned next to the icon with "zero layout
 * impact", which is precisely why it kept covering things: out of flow and
 * anchored to the actions edge, a 192px box lands on whatever occupies that
 * strip. That was the tail of the centred nav on desktop — "Information" was
 * fully hidden at 1024px in English, "معلومات" in Arabic — and the logo on
 * mobile. Tuning the offsets only moved the collision to a different width.
 *
 * Giving the field its own full-width row means there is nothing beside it to
 * cover, at any viewport and in either direction.
 */
function SearchPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isArabic } = useLanguage();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    // preventScroll: the field starts above its strip and slides in; focusing
    // it must not scroll the page to where it is mid-animation.
    if (open) inputRef.current?.focus({ preventScroll: true });
    else setQuery("");
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate({ to: "/search", search: { q: query.trim() } });
    onClose();
  };

  // Always mounted, so closing can animate too: the strip opens from no height
  // (grid rows 0fr -> 1fr) while the field slides down from above it and fades
  // in. Out of reach of the keyboard and screen readers while shut.
  return (
    <div
      id="site-search-panel"
      inert={!open || undefined}
      className={
        "grid bg-background transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none " +
        (open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")
      }
    >
      <div className={"overflow-hidden " + (open ? "border-t border-border" : "")}>
        <form
          onSubmit={handleSubmit}
          dir={isArabic ? "rtl" : "ltr"}
          className={
            "max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none " +
            (open ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0")
          }
        >
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
            placeholder={isArabic ? "ابحث..." : "Search..."}
            aria-label={isArabic ? "ابحث" : "Search"}
            className={`w-full px-4 py-2 border border-border rounded-full bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent transition-colors text-sm ${
              isArabic ? "font-arabic text-[15px] sm:text-[17px] text-right" : ""
            }`}
          />
        </form>
      </div>
    </div>
  );
}

function LanguageSwitcher() {
  const { lang, setLang } = useLanguage();
  return (
    <div className="flex items-center shrink-0 rounded-full border border-border bg-secondary/60 p-0.5 gap-0.5">
      {LANG_OPTIONS.map(({ code, label, ariaLabel }) => {
        const active = lang === code;
        return (
          <button
            key={code}
            aria-label={ariaLabel}
            onClick={() => setLang(code)}
            className={[
              "rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[12px] sm:text-[12px] font-medium transition-all duration-200 select-none",
              code === "ar" ? "font-arabic tracking-normal" : "tracking-wide",
              active
                ? "bg-accent text-white shadow-sm scale-105"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary",
            ].join(" ")}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function NavItem({ item }: { item: Item }) {
  const { t, isArabic } = useLanguage();
  const label = t(item.labelKey);
  // Each section has its own color (see SECTION_COLORS), applied on hover
  // *and* while active (i.e. the current route is inside that section) to
  // the trigger and every link in its dropdown, rather than one shared
  // accent for every section. A CSS variable set via inline style, read back
  // by a static Tailwind arbitrary-value class, rather than a color baked
  // into the class name: the value is only known at runtime, but the class
  // string still has to be a literal for Tailwind's build-time scan to
  // generate it.
  const hoverStyle = item.color
    ? ({ "--section-hover": item.color } as React.CSSProperties)
    : undefined;
  const hoverClass = item.color ? "hover:text-[var(--section-hover)]" : "hover:text-accent";
  const activeClass = item.color
    ? "data-[status=active]:text-[var(--section-hover)]"
    : "data-[status=active]:text-accent";

  if (!item.children) {
    return (
      <Link
        to={item.to!}
        activeOptions={{ exact: item.to === "/" }}
        style={hoverStyle}
        className={[
          "px-2.5 py-2 font-medium text-foreground/80 transition-colors whitespace-nowrap",
          hoverClass,
          activeClass,
          isArabic ? "font-arabic text-[19px]" : "text-[17px]",
        ].join(" ")}
      >
        {label}
      </Link>
    );
  }

  const triggerClassName = [
    "px-2.5 py-2 font-medium text-foreground/80 transition-colors inline-flex items-center gap-1 whitespace-nowrap",
    hoverClass,
    activeClass,
    isArabic ? "font-arabic text-[19px]" : "text-[17px]",
  ].join(" ");

  return (
    <div className="relative group shrink-0">
      {item.to ? (
        <Link to={item.to} className={triggerClassName} style={hoverStyle}>
          {label}
          <ChevronDown className="h-3 w-3 shrink-0" />
        </Link>
      ) : (
        <button className={triggerClassName} style={hoverStyle}>
          {label}
          <ChevronDown className="h-3 w-3 shrink-0" />
        </button>
      )}
      <div
        className={`absolute ${isArabic ? "right-0" : "left-0"} top-full pt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 pointer-events-none group-hover:pointer-events-auto`}
      >
        <div className="min-w-56 bg-card border border-border rounded-md shadow-lg py-2 pointer-events-auto">
          {item.children.map((c) => (
            <Link
              key={c.labelKey}
              to={c.to}
              style={hoverStyle}
              className={[
                "block px-4 py-2 text-sm text-foreground/80 hover:bg-secondary",
                hoverClass,
                activeClass,
                isArabic ? "font-arabic text-right" : "",
              ].join(" ")}
            >
              {t(c.labelKey)}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function MobileNav({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const nav = useNav();
  const { t, isArabic } = useLanguage();
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div
      className="lg:hidden overflow-hidden border-t border-border bg-background"
      style={{
        maxHeight: open ? "80vh" : "0px",
        overflowY: open ? "auto" : "hidden",
        transition: "max-height 0.3s ease",
      }}
    >
      <nav className="px-4 py-2" dir={isArabic ? "rtl" : "ltr"}>
        {nav.map((item) => {
          const sectionStyle = item.color
            ? ({ "--section-hover": item.color } as React.CSSProperties)
            : undefined;
          const activeClass = item.color
            ? "data-[status=active]:text-[var(--section-hover)]"
            : "data-[status=active]:text-accent";
          return (
            <div key={item.labelKey} className="border-b border-border last:border-b-0">
              {item.children ? (
                <>
                  <div className="flex items-center justify-between">
                    {item.to ? (
                      <Link
                        to={item.to}
                        onClick={onNavigate}
                        style={sectionStyle}
                        className={[
                          "flex-1 py-3 font-medium text-foreground/80",
                          activeClass,
                          isArabic ? "font-arabic text-[18px]" : "text-[17px]",
                        ].join(" ")}
                      >
                        {t(item.labelKey)}
                      </Link>
                    ) : (
                      <span
                        className={[
                          "flex-1 py-3 font-medium text-foreground/80",
                          isArabic ? "font-arabic text-[18px]" : "text-[17px]",
                        ].join(" ")}
                      >
                        {t(item.labelKey)}
                      </span>
                    )}
                    <button
                      onClick={() =>
                        setExpanded((cur) => (cur === item.labelKey ? null : item.labelKey))
                      }
                      aria-label={expanded === item.labelKey ? "Collapse" : "Expand"}
                      aria-expanded={expanded === item.labelKey}
                      className="p-3 -m-3 shrink-0"
                    >
                      <ChevronDown
                        className="h-4 w-4 shrink-0 transition-transform duration-200"
                        style={{
                          transform: expanded === item.labelKey ? "rotate(180deg)" : "rotate(0deg)",
                        }}
                      />
                    </button>
                  </div>
                  <div
                    className="overflow-hidden"
                    style={{
                      maxHeight: expanded === item.labelKey ? "600px" : "0px",
                      transition: "max-height 0.25s ease",
                    }}
                  >
                    <div className={`pb-2 flex flex-col gap-0.5 ${isArabic ? "pr-3" : "pl-3"}`}>
                      {item.children.map((c) => (
                        <Link
                          key={c.labelKey}
                          to={c.to}
                          onClick={onNavigate}
                          style={sectionStyle}
                          className={[
                            "block py-2 text-sm text-foreground/75",
                            item.color ? "hover:text-[var(--section-hover)]" : "hover:text-accent",
                            activeClass,
                          ].join(" ")}
                        >
                          {t(c.labelKey)}
                        </Link>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <Link
                  to={item.to!}
                  onClick={onNavigate}
                  style={sectionStyle}
                  className={[
                    "block py-3 font-medium text-foreground/80",
                    activeClass,
                    isArabic ? "font-arabic text-[18px]" : "text-[17px]",
                  ].join(" ")}
                >
                  {t(item.labelKey)}
                </Link>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}

export function SiteHeader() {
  const nav = useNav();
  const { isArabic } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-background border-b border-border">
      <div
        className="h-1"
        style={{
          background:
            "linear-gradient(90deg, var(--brand-cyan) 0%, var(--brand-cyan) 33%, var(--brand-magenta) 33%, var(--brand-magenta) 66%, oklch(0.18 0.01 270) 66%, oklch(0.18 0.01 270) 100%)",
        }}
      />
      {/* Full-width wrapper keeps the logo pinned to the leading edge.
          overflow-hidden only below lg: it stops the wide logo from forcing
          horizontal scroll on mobile, but must NOT clip on desktop or it would
          cut off the nav dropdowns (which hang below the header row). */}
      <div className="w-full overflow-hidden lg:overflow-visible">
        {/*
          dir follows the active language: logo / nav / actions mirror to
          RTL in Arabic and stay LTR in English — nothing is locked anymore.
          Row height uses px-based arbitrary values (not rem) so it can't be
          shrunk/enlarged by the html.lang-ar scale, and shrinks responsively
          so the logo (a wide ~3:1 image) never forces the page wider than
          the viewport on mobile.

          Mobile layout: [logo_shrink | spacer | actions]
          Desktop layout: [logo_shrink | nav_center | actions]
        */}
        <div
          dir={isArabic ? "rtl" : "ltr"}
          className="grid grid-cols-[minmax(0,_auto)_1fr_auto] items-stretch h-[60px] sm:h-[80px] lg:h-[101px]"
        >
          {/* Logo block fills header height and stays flush to the leading edge */}
          <Link
            to="/"
            className="flex items-stretch shrink-0 min-w-0 h-[60px] sm:h-[80px] lg:h-[101px]"
          >
            <img
              src={logo}
              alt="Dignity Initiative"
              style={{
                height: "100%",
                width: "auto",
                display: "block",
                maxHeight: "100%",
                objectFit: "contain",
              }}
              className="object-contain"
            />
          </Link>

          {/* Desktop nav — vertically centered, hidden below lg to avoid overflow */}
          <nav className="hidden lg:flex items-center justify-center gap-0 overflow-visible self-center px-4 sm:px-6">
            {nav.map((item) => (
              <NavItem key={item.labelKey} item={item} />
            ))}
          </nav>

          {/* Search + Language switcher + mobile menu toggle — vertically centered.
              col-start-3: below lg the nav is display:none and takes no grid
              cell, so without it this cluster would fall into the 1fr middle
              column and sit right beside the logo instead of the far edge. */}
          <div className="col-start-3 justify-self-end self-center pe-2 sm:pe-4 lg:pe-8 flex items-center gap-1 sm:gap-2 lg:gap-3 shrink-0">
            <SearchToggle open={searchOpen} onToggle={() => setSearchOpen((o) => !o)} />
            <LanguageSwitcher />
            <button
              onClick={() => setMobileOpen((o) => !o)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              className="lg:hidden p-2 text-foreground/80 hover:text-accent transition-colors"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Outside the row wrapper above: that wrapper is overflow-hidden below
          lg to stop the wide logo forcing horizontal scroll, and the panel
          must not be clipped by it. */}
      <SearchPanel open={searchOpen} onClose={() => setSearchOpen(false)} />

      <MobileNav open={mobileOpen} onNavigate={() => setMobileOpen(false)} />
    </header>
  );
}

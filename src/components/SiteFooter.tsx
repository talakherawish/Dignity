import { ExternalLink, Facebook, Mail, Send, X, Youtube } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useLanguage } from "@/contexts/LanguageContext";
import { subscribeToMailingList } from "@/lib/payload";
// Reversed lockup: the black type and the black wedge of the disc are white,
// the cyan/magenta wedges and the Birzeit tree keep their colours, and the
// white plate behind the header version is transparent here.
import logoWhite from "@/assets/dignity-logo-white.png";

const PHONE_TEL_HREF = "tel:+97222982169";

const ADDRESS_MAP_LINK = "https://maps.app.goo.gl/XhiS7J5itvxw3mGy9";

// The footer's one link line: the two resource pages first, then the legal
// pages. Both resource pages also sit in the header's Information menu, so
// these are a convenience rather than the only way in.
const FOOTER_LINKS = [
  { key: "footer.studying" as const, to: "/information/readings" as const },
  { key: "footer.databases" as const, to: "/information/databases" as const },
  { key: "footer.disclaimer" as const, to: "/disclaimer" as const },
  { key: "footer.privacy" as const, to: "/privacy" as const },
] as const;

const EMPTY_SUBSCRIBE_FORM = { firstName: "", lastName: "", email: "", phone: "" };

// The one piece of punctuation holding the compact lines together, in place
// of the rules and borders the old footer used to separate things with.
function Separator() {
  return (
    <span aria-hidden="true" className="text-white/25">
      ·
    </span>
  );
}

export function SiteFooter() {
  const { t, isArabic } = useLanguage();
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(false);
  const [form, setForm] = useState(EMPTY_SUBSCRIBE_FORM);

  function closeSubscribe() {
    setSubscribeOpen(false);
    setSubmitted(false);
    setSubmitting(false);
    setError(false);
    setForm(EMPTY_SUBSCRIBE_FORM);
  }

  // Bound to the document so Escape closes the modal from any focused field.
  useEffect(() => {
    if (!subscribeOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeSubscribe();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [subscribeOpen]);

  // Manual fallback for when the automatic notification can't be trusted (or
  // just failed) -- a mailto: pre-filled with whatever the visitor has
  // typed so far, so they don't have to retype it in their own mail app.
  const mailtoHref = `mailto:Dignity@birzeit.edu?subject=${encodeURIComponent(
    "Mailing list signup",
  )}&body=${encodeURIComponent(
    `${form.firstName} ${form.lastName} would like to be added to the mailing list.\n\nEmail: ${form.email}\nPhone: ${form.phone}`,
  )}`;

  // The links and small print; the address beside them is one step larger.
  const smallText = isArabic ? "text-[17px]" : "text-[15px]";

  return (
    <footer className="border-t border-border bg-[var(--footer-bg)] text-primary-foreground">
      {/* Accent bar */}
      <div
        className="h-1"
        style={{
          background:
            "linear-gradient(90deg, var(--brand-cyan) 0%, var(--brand-cyan) 33%, var(--brand-magenta) 33%, var(--brand-magenta) 66%, var(--footer-bg) 66%, var(--footer-bg) 100%)",
        }}
      />

      {/* One band, not four. The footer used to run a centred logo, then two
          headed columns (Contact, Subscribe), then a ruled bottom bar of
          copyright, bordered resource chips and legal links -- a lot of
          chrome, and three horizontal rules, for what is really three things:
          whose site this is, how to reach us, and the small print. It now
          sits on a single row: mark and address at the leading edge, socials,
          copyright and link line at the trailing edge. The uppercase column
          headings, the subscribe blurb and the chip borders went with it,
          which is most of the height saved.

          The row only starts at lg: -- the two groups together need about
          1000px before they stop crowding each other, so below that it stays
          one centred column, in the order mark, address, actions, small
          print. */}
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-7 px-4 py-8 text-center lg:flex-row lg:items-center lg:justify-between lg:gap-10 md:px-6 lg:py-6 lg:text-start lg:px-8">
        {/* Who, and where */}
        <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-center lg:gap-6">
          {/* Reversed lockup, smaller than the header's ~246px so the two
              don't read as the same element printed twice down the page. */}
          <img
            src={logoWhite}
            alt="Dignity Initiative — Birzeit University"
            width={1200}
            height={492}
            className="h-auto w-full max-w-[220px] shrink-0 lg:max-w-[176px]"
          />
          {/* Four lines: name, address, phone and fax, email. Every string here
              comes from Payload, so no length is guaranteed -- each segment
              is kept nowrap so a line that does outgrow its column breaks
              between segments rather than mid-address or mid-number. */}
          <address className="not-italic flex flex-col gap-1.5 text-sm leading-normal text-white/75 md:gap-1">
            <a
              href={ADDRESS_MAP_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 font-semibold text-white/90 transition-colors hover:text-[color:var(--brand-magenta)] lg:justify-start"
            >
              {t("footer.university")}
              <ExternalLink className="h-3 w-3 shrink-0 text-white/35" aria-hidden="true" />
            </a>
            <p className="flex flex-wrap justify-center gap-x-2 lg:justify-start">
              <span className="whitespace-nowrap">{t("footer.pobox")}</span>
              <Separator />
              <span className="whitespace-nowrap">{t("footer.zip")}</span>
            </p>
            <p className="flex flex-wrap justify-center gap-x-2 lg:justify-start">
              <a
                href={PHONE_TEL_HREF}
                className="whitespace-nowrap transition-colors hover:text-[color:var(--brand-magenta)]"
              >
                {t("footer.phone")}
              </a>
              {/* Not on phones, where the two can end up on separate lines. */}
              <span className="hidden sm:inline">
                <Separator />
              </span>
              <span className="whitespace-nowrap">{t("footer.fax")}</span>
            </p>
            <p>
              <a
                href="mailto:Dignity@birzeit.edu"
                className="whitespace-nowrap transition-colors hover:text-[color:var(--brand-magenta)]"
              >
                {t("footer.email")}
              </a>
            </p>
          </address>
        </div>

        {/* Links, then actions, with the small print under them */}
        <div className="flex flex-col items-center gap-4 lg:items-end lg:gap-3">
          {/* A bar of chips rather than four dot-separated words: run as
              plain small print they sat at the same weight as the copyright
              under them and disappeared, which is the opposite of what four
              links people might actually want should do. Each one is a
              surface again -- 36px tall, for text large enough to read, with no
              icons, so all four match and the row is a thin strip rather
              than the block it used to be. Pills, to go with the circles and
              the Subscribe button below them.

              First in the column: navigate, act, small print. */}
          <nav className="flex flex-wrap items-center justify-center gap-1.5 lg:justify-end">
            {FOOTER_LINKS.map(({ key, to }) => (
              <Link
                key={key}
                to={to}
                className={`inline-flex h-9 items-center rounded-full border border-white/15 bg-white/5 px-3.5 font-medium whitespace-nowrap text-white/80 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white ${smallText}`}
              >
                {t(key)}
              </Link>
            ))}
          </nav>

          {/* flex-col-reverse below sm: the socials come first in the DOM, but
              stacked on a phone the Subscribe call to action belongs above
              them rather than buried under a row of icons. */}
          <div className="flex w-full flex-col-reverse items-center gap-3 sm:w-auto sm:flex-row sm:gap-2.5">
            <div className="flex items-center gap-2.5">
              {[
                {
                  Icon: Facebook,
                  label: "Facebook",
                  href: "https://www.facebook.com/dignity.initiative.bzu",
                },
                {
                  Icon: Youtube,
                  label: "YouTube",
                  href: "https://www.youtube.com/@bzu-dignityinitiative6199",
                },
                { Icon: Mail, label: "Contact", href: "mailto:Dignity@birzeit.edu" },
              ].map(({ Icon, label, href }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  {...(href.startsWith("http")
                    ? { target: "_blank", rel: "noopener noreferrer" }
                    : {})}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white/80 transition-colors hover:border-white/60 hover:text-white"
                >
                  {/* Drawn heavier and brighter than the text around them: at
                      45% white and 14px they read as smudges on the dark
                      green rather than as buttons. */}
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2.25} />
                </a>
              ))}
            </div>
            {/* A pill rather than the square chip it was, the same height as
                the circles beside it, so the row reads as one row. Full width
                and a 44px tap target on a phone. */}
            <button
              type="button"
              onClick={() => setSubscribeOpen(true)}
              className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[color:var(--brand-magenta)] px-5 text-sm font-medium text-white transition-colors hover:bg-[color:var(--brand-magenta)]/80 sm:w-auto md:h-10"
            >
              <Send className="h-3.5 w-3.5" />
              {t("footer.subscribe.btn")}
            </button>
          </div>

          <p className={`text-white/65 ${smallText}`}>{t("footer.copyright")}</p>
        </div>
      </div>

      {subscribeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={closeSubscribe}
          role="dialog"
          aria-modal="true"
          aria-label={t("footer.subscribe.modalTitle")}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-md bg-card text-card-foreground shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
              <div>
                <h3 className="font-serif text-lg font-semibold">
                  {t("footer.subscribe.modalTitle")}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("footer.subscribe.modalDesc")}
                </p>
              </div>
              <button
                type="button"
                onClick={closeSubscribe}
                aria-label={isArabic ? "إغلاق" : "Close"}
                className="shrink-0 rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitted ? (
              <div className="px-6 py-8 text-center">
                <p className="text-sm font-medium">{t("footer.subscribe.success")}</p>
                <a
                  href={mailtoHref}
                  className="mt-2 inline-block text-xs text-muted-foreground underline decoration-dotted underline-offset-2 hover:text-foreground transition-colors"
                >
                  {t("footer.subscribe.mailtoFallback")}
                </a>
                <button
                  type="button"
                  onClick={closeSubscribe}
                  className="mt-4 block mx-auto h-9 px-4 rounded-sm bg-[color:var(--brand-magenta)] text-white text-xs font-medium hover:bg-[color:var(--brand-magenta)]/80 transition-colors"
                >
                  {isArabic ? "إغلاق" : "Close"}
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setError(false);
                  setSubmitting(true);
                  subscribeToMailingList(form)
                    .then(() => setSubmitted(true))
                    .catch(() => setError(true))
                    .finally(() => setSubmitting(false));
                }}
                className="px-6 py-5 space-y-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
                      {t("footer.subscribe.firstName")}
                    </span>
                    <input
                      type="text"
                      required
                      value={form.firstName}
                      onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                      className="h-9 w-full rounded-sm border border-input bg-transparent px-3 text-sm focus:outline-none focus:border-[color:var(--brand-magenta)] transition-colors"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
                      {t("footer.subscribe.lastName")}
                    </span>
                    <input
                      type="text"
                      required
                      value={form.lastName}
                      onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                      className="h-9 w-full rounded-sm border border-input bg-transparent px-3 text-sm focus:outline-none focus:border-[color:var(--brand-magenta)] transition-colors"
                    />
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
                    {t("footer.subscribe.email")}
                  </span>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder={t("footer.subscribe.placeholder")}
                    className="h-9 w-full rounded-sm border border-input bg-transparent px-3 text-sm focus:outline-none focus:border-[color:var(--brand-magenta)] transition-colors"
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-[11px] uppercase tracking-[0.14em] font-semibold text-muted-foreground">
                    {t("footer.subscribe.phone")}
                  </span>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    className="h-9 w-full rounded-sm border border-input bg-transparent px-3 text-sm focus:outline-none focus:border-[color:var(--brand-magenta)] transition-colors"
                  />
                </label>
                {error && (
                  <p className="text-xs text-destructive">
                    {t("footer.subscribe.error")}{" "}
                    <a href={mailtoHref} className="underline decoration-dotted underline-offset-2">
                      {t("footer.subscribe.mailtoFallback")}
                    </a>
                  </p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 w-full rounded-sm bg-[color:var(--brand-magenta)] text-white text-xs font-medium hover:bg-[color:var(--brand-magenta)]/80 transition-colors disabled:opacity-60"
                >
                  {submitting ? t("footer.subscribe.sending") : t("footer.subscribe.btn")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}

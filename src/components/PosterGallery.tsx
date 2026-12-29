import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, FileText, X } from "lucide-react";
import { DownloadMenu } from "@/components/DownloadMenu";
import { FormattedText } from "@/components/RichText";
import { useLanguage } from "@/contexts/LanguageContext";
import { openFileInNewTab } from "@/lib/payload";
import { localized, type PictureItem } from "@/lib/pictureItem";

/**
 * The Posters page: large pictures, four to a row, each with its title centred
 * under it. Pressing one shows it full screen, where the arrows (or the arrow
 * keys) go through the rest and its file can be opened or downloaded.
 */

/** The gallery's columns, shared with its loading skeleton. */
const COLUMNS =
  "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-7 sm:gap-y-12";

const EASE = "duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none";

export function PosterGallerySkeleton() {
  return (
    <div className={COLUMNS}>
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="aspect-[5/7] animate-pulse rounded-xl bg-secondary/30" />
      ))}
    </div>
  );
}

export function PosterGallery({ posters }: { posters: PictureItem[] }) {
  const { t, isArabic } = useLanguage();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const close = useCallback(() => setOpenIndex(null), []);

  return (
    <>
      <ul className={COLUMNS} dir={isArabic ? "rtl" : "ltr"}>
        {posters.map((poster, index) => {
          const { title, titleRich, file, image } = localized(poster, isArabic);
          const landscape = !!image.width && !!image.height && image.width > image.height;
          return (
            <li key={poster.id} className="group relative min-w-0">
              <button
                type="button"
                onClick={() => setOpenIndex(index)}
                className="block w-full cursor-zoom-in text-center"
              >
                <span
                  className={`flex aspect-[5/7] items-center justify-center overflow-hidden rounded-xl transition-shadow ${EASE} group-hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.3)]`}
                >
                  {image.url ? (
                    <img
                      src={image.url}
                      srcSet={image.srcSet}
                      sizes="(min-width: 1024px) 290px, (min-width: 768px) 33vw, 50vw"
                      alt=""
                      loading={index < 4 ? "eager" : "lazy"}
                      className={"h-full w-full " + (landscape ? "object-contain" : "object-cover")}
                    />
                  ) : (
                    <FileText className="h-10 w-10 text-muted-foreground/50" />
                  )}
                </span>
                <span
                  className={`mt-3 block font-serif text-base leading-snug text-balance break-words text-primary transition-colors sm:text-lg sm:leading-snug ${EASE} group-hover:text-accent`}
                >
                  <FormattedText rich={titleRich} text={title} />
                </span>
              </button>
              {file.url && (
                <DownloadMenu
                  fileUrl={file.url}
                  fileName={file.name}
                  fileMimeType={file.type}
                  fileSize={file.size}
                  otherFormats={poster.otherFormats}
                  label={t("publications.download")}
                />
              )}
            </li>
          );
        })}
      </ul>
      {openIndex !== null && posters[openIndex] && (
        <PosterViewer posters={posters} index={openIndex} onChange={setOpenIndex} onClose={close} />
      )}
    </>
  );
}

const VIEWER_BUTTON =
  "inline-flex items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white";
const VIEWER_PILL =
  "inline-flex h-10 items-center gap-2 rounded-full border border-white/30 px-4 text-sm text-white/90 transition-colors hover:bg-white/10 hover:text-white";

/** One poster, full screen. A real <dialog>, so the browser keeps focus inside it. */
function PosterViewer({
  posters,
  index,
  onChange,
  onClose,
}: {
  posters: PictureItem[];
  index: number;
  onChange: (index: number) => void;
  onClose: () => void;
}) {
  const { t, isArabic } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const poster = posters[index];
  const { title, titleRich, file, image } = localized(poster, isArabic);
  const year = new Date(poster.date).getFullYear() || null;
  // The gallery's own small picture, already loaded, shows until the full one arrives.
  const small = image.srcSet?.split(" ")[0];
  const step = (by: number) => onChange((index + by + posters.length) % posters.length);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const before = document.activeElement as HTMLElement | null;
    dialog.showModal();
    // The page behind shouldn't scroll under it.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      before?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      dir={isArabic ? "rtl" : "ltr"}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        // In Arabic the left arrow points at the next poster.
        if (e.key === "ArrowRight") step(isArabic ? -1 : 1);
        if (e.key === "ArrowLeft") step(isArabic ? 1 : -1);
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none animate-[fadeIn_0.4s_ease-out] bg-black/95 text-white backdrop:bg-transparent motion-reduce:animate-none"
    >
      <div className="flex h-full flex-col">
        <div className="relative z-10 flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
          {file.url && (
            <>
              <DownloadMenu
                key={poster.id}
                pill
                buttonClass={VIEWER_PILL}
                fileUrl={file.url}
                fileName={file.name}
                fileMimeType={file.type}
                fileSize={file.size}
                otherFormats={poster.otherFormats}
                label={t("publications.download")}
              />
              <button
                type="button"
                onClick={() => openFileInNewTab(file.url, file.type)}
                className={VIEWER_PILL}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {isArabic ? "افتح الملف" : "Open file"}
              </button>
            </>
          )}
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label={isArabic ? "إغلاق" : "Close"}
            className={VIEWER_BUTTON + " ms-auto h-10 w-10"}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Pressing beside the poster closes it; pressing the poster doesn't. */}
        <div
          className="flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20"
          onClick={(e) => e.target === e.currentTarget && onClose()}
        >
          {image.url && (
            <img
              key={poster.id}
              src={image.url}
              width={image.width}
              height={image.height}
              alt={title}
              style={
                small
                  ? { backgroundImage: `url("${small}")`, backgroundSize: "100% 100%" }
                  : undefined
              }
              className="h-auto max-h-full w-auto max-w-full animate-[fadeIn_0.4s_ease-out] object-contain motion-reduce:animate-none"
            />
          )}
        </div>

        <div className="px-16 py-4 text-center sm:px-20" aria-live="polite">
          <p className="font-serif text-lg leading-snug text-balance">
            <FormattedText rich={titleRich} text={title} />
          </p>
          <p className="mt-0.5 text-xs text-white/70">
            {year && `${year} · `}
            <bdi>
              {index + 1} / {posters.length}
            </bdi>
          </p>
        </div>

        {posters.length > 1 &&
          ([-1, 1] as const).map((by) => {
            const Icon = by < 0 ? ChevronLeft : ChevronRight;
            const label =
              by < 0 ? (isArabic ? "السابق" : "Previous") : isArabic ? "التالي" : "Next";
            return (
              <button
                key={by}
                type="button"
                onClick={() => step(by)}
                aria-label={label}
                className={
                  VIEWER_BUTTON +
                  " absolute bottom-4 h-11 w-11 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 " +
                  (by < 0 ? "start-3 sm:start-5" : "end-3 sm:end-5")
                }
              >
                <Icon className={"h-6 w-6" + (isArabic ? " rotate-180" : "")} />
              </button>
            );
          })}
      </div>
    </dialog>
  );
}

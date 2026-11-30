import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * A picture shown whole, uncropped and as large as the window allows, over a
 * dark backdrop. For images the page itself crops to fit a frame -- the news
 * banner (21:9) and the homepage slideshow -- which cut the top and bottom
 * off anything taller: a poster, a portrait, a flyer with text on it.
 *
 * Closes on the X, a click on the backdrop, or Escape. Portalled to <body> so
 * no overflow-hidden or transformed ancestor clips the fixed overlay.
 */
export function ImageViewer({
  src,
  srcSet,
  alt,
  onClose,
}: {
  src: string;
  srcSet?: string;
  alt: string;
  onClose: () => void;
}) {
  const { isArabic } = useLanguage();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    // The page behind the viewer shouldn't scroll under it.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 sm:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={alt || (isArabic ? "عرض الصورة" : "Image viewer")}
    >
      <button
        type="button"
        onClick={onClose}
        autoFocus
        aria-label={isArabic ? "إغلاق" : "Close"}
        className="absolute end-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition-colors hover:bg-white/10 hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>
      {/* Clicking the picture itself shouldn't dismiss -- only the backdrop. */}
      <img
        src={src}
        srcSet={srcSet}
        sizes="100vw"
        alt={alt}
        onClick={(event) => event.stopPropagation()}
        className="max-h-full max-w-full object-contain"
      />
    </div>,
    document.body,
  );
}

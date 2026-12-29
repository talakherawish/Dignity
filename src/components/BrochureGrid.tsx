import { FileText } from "lucide-react";
import { DownloadMenu } from "@/components/DownloadMenu";
import { FormattedText } from "@/components/RichText";
import { useLanguage } from "@/contexts/LanguageContext";
import { isLandscapeSize, landscapeFirst } from "@/lib/ordering";
import { openFileInNewTab } from "@/lib/payload";
import { localized, type PictureItem } from "@/lib/pictureItem";

const EASE = "duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none";

/** An A4 page, for a cover whose size isn't known. */
const PAGE_RATIO = 1 / 1.414;

/**
 * The Brochures page: three large covers to a row with no outline, each with
 * its title centred under it. Pressing one opens its file.
 *
 * Folded and single-page brochures are the same paper turned either way, so
 * they are shown at the same size: a cover's longer side always equals the
 * column's width. The two rows each item spans are the grid's own (subgrid),
 * which keeps the covers' lower edges and the titles level across a row.
 */
export function BrochureGrid({ items }: { items: PictureItem[] }) {
  const { t, isArabic } = useLanguage();
  const ordered = landscapeFirst(
    items,
    (item) => isLandscapeSize(item.previewWidth, item.previewHeight),
    (item) => item.date,
  );

  return (
    <ul
      className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3"
      dir={isArabic ? "rtl" : "ltr"}
    >
      {ordered.map((item) => {
        const { title, titleRich, file, image } = localized(item, isArabic);
        const ratio = image.width && image.height ? image.width / image.height : PAGE_RATIO;
        const open = () => file.url && openFileInNewTab(file.url, file.type);
        return (
          <li
            key={item.id}
            className="group row-span-2 mb-12 grid min-w-0 grid-rows-subgrid justify-items-center gap-y-3"
          >
            <div className="relative self-end" style={{ width: `${Math.min(ratio, 1) * 100}%` }}>
              {/* The title below is the button people tab to; this is the same
                  press on the picture. */}
              <div
                onClick={open}
                style={{ aspectRatio: ratio }}
                className={`flex cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-secondary/20 transition-shadow ${EASE} group-hover:shadow-[0_16px_36px_-12px_rgba(0,0,0,0.3)]`}
              >
                {image.url ? (
                  <img
                    src={image.url}
                    srcSet={image.srcSet}
                    sizes="(min-width: 1024px) 390px, (min-width: 640px) 50vw, 100vw"
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <FileText className="h-10 w-10 text-muted-foreground/50" />
                )}
              </div>
              {file.url && (
                <DownloadMenu
                  fileUrl={file.url}
                  fileName={file.name}
                  fileMimeType={file.type}
                  fileSize={file.size}
                  otherFormats={item.otherFormats}
                  label={t("publications.download")}
                />
              )}
            </div>
            <button
              type="button"
              onClick={open}
              className={`max-w-full self-start text-center font-serif text-base leading-snug text-balance break-words text-primary transition-colors sm:text-lg sm:leading-snug ${EASE} group-hover:text-accent`}
            >
              <FormattedText rich={titleRich} text={title} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

import type { PayloadPublication } from "@/lib/payload";

/** A publication known by its picture: a poster or a brochure. */
export type PictureItem = {
  id: string;
  title: string;
  titleAr?: string;
  titleRich?: unknown;
  titleRichAr?: unknown;
  date: string;
  fileUrl: string;
  fileMimeType?: string;
  fileName?: string;
  fileSize?: number;
  fileUrlAr: string;
  fileMimeTypeAr?: string;
  fileNameAr?: string;
  fileSizeAr?: number;
  otherFormats?: PayloadPublication["otherFormats"];
  previewUrl: string;
  previewSrcSet?: string;
  previewWidth?: number;
  previewHeight?: number;
  previewUrlAr?: string;
  previewSrcSetAr?: string;
  previewWidthAr?: number;
  previewHeightAr?: number;
};

/** What an item shows in this language: the Arabic file and picture when it has them. */
export function localized(item: PictureItem, isArabic: boolean) {
  const arFile = isArabic && !!item.fileUrlAr;
  const arImage = isArabic && !!item.previewUrlAr;
  return {
    title: (isArabic && item.titleAr) || item.title,
    titleRich: isArabic && item.titleAr ? item.titleRichAr : item.titleRich,
    file: arFile
      ? {
          url: item.fileUrlAr,
          type: item.fileMimeTypeAr,
          name: item.fileNameAr,
          size: item.fileSizeAr,
        }
      : {
          url: item.fileUrl,
          type: item.fileMimeType,
          name: item.fileName,
          size: item.fileSize,
        },
    image: arImage
      ? {
          url: item.previewUrlAr,
          srcSet: item.previewSrcSetAr,
          width: item.previewWidthAr,
          height: item.previewHeightAr,
        }
      : {
          url: item.previewUrl,
          srcSet: item.previewSrcSet,
          width: item.previewWidth,
          height: item.previewHeight,
        },
  };
}

import { Link } from "@tanstack/react-router";
import { BookOpen, FileText } from "lucide-react";
import { DownloadMenu } from "@/components/DownloadMenu";
import { ParticipantLink } from "@/components/ParticipantModal";
import { FormattedText } from "@/components/RichText";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  bookPage,
  formatted,
  mediaSrcSet,
  mediaUrl,
  populated,
  resolveAttachment,
  type PayloadParticipant,
  type PayloadPublication,
} from "@/lib/payload";
import { isLandscapeSize } from "@/lib/ordering";

/** The address of the reader on a book's own page -- "Read the book" lands on it. */
export const BOOK_READER_ID = "read";

const EASE = "ease-[cubic-bezier(0.22,0.61,0.36,1)]";

/**
 * A book on the Books page: its cover large, beside its title, authors, the
 * opening paragraph of its description, publisher details, and two actions.
 *
 * The two actions look different on purpose. Reading is the main thing to
 * do, so it is a solid pill; downloading is the quieter second choice, an
 * outlined one.
 */
export function BookFeature({ book }: { book: PayloadPublication }) {
  const { t, lang, isArabic } = useLanguage();
  const isAr = lang === "ar";
  const slug = bookPage(book) ?? book.id;
  const title = formatted(book, "title", isAr);
  const intro = formatted(book, "description", isAr).text?.split("\n")[0].trim();
  const authors = populated<PayloadParticipant>(book.authorParticipants);
  const typedAuthor = isAr ? book.authorAr || book.author : book.author;
  const year = book.date ? new Date(book.date).getFullYear() || null : null;
  const imageIsPhoto = book.image?.mimeType?.startsWith("image/") ?? false;
  const cover = imageIsPhoto ? book.image : (book.image?.thumbnail ?? book.file?.thumbnail);
  const landscape = isLandscapeSize(cover?.width, cover?.height);
  const file = resolveAttachment(book.file, book.fileAr, isAr).value;
  const fileUrl = mediaUrl(file);

  const details = (
    [
      [
        isArabic ? "الناشر" : "Publisher",
        isAr ? book.publisherAr || book.publisher : book.publisher,
      ],
      [isArabic ? "عدد الصفحات" : "Pages", book.pageCount],
      ["ISBN", book.isbn],
    ] as [string, string | number | undefined][]
  ).filter(([, value]) => value);

  return (
    <article
      dir={isArabic ? "rtl" : "ltr"}
      className="mx-auto grid max-w-5xl items-center gap-7 text-start md:grid-cols-2 md:gap-9 lg:gap-12"
    >
      <Link
        to="/publications/books/$slug"
        params={{ slug }}
        tabIndex={-1}
        aria-hidden="true"
        className={
          `block w-full overflow-hidden bg-secondary/20 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)] transition-shadow duration-500 ${EASE} hover:shadow-[0_26px_54px_-18px_rgba(0,0,0,0.6)] motion-reduce:transition-none ` +
          (landscape ? "" : "mx-auto max-w-[300px]")
        }
      >
        {cover ? (
          <img
            src={mediaUrl(cover)}
            srcSet={mediaSrcSet(cover)}
            sizes={landscape ? "(min-width: 768px) 490px, 100vw" : "300px"}
            width={cover.width}
            height={cover.height}
            alt=""
            className="block h-auto w-full"
          />
        ) : (
          <span className="flex aspect-[1/1.41] items-center justify-center">
            <FileText className="h-10 w-10 text-muted-foreground/50" />
          </span>
        )}
      </Link>

      <div className="min-w-0">
        <h2 className="font-serif text-2xl leading-tight text-balance text-primary lg:text-3xl">
          <Link
            to="/publications/books/$slug"
            params={{ slug }}
            className={`transition-colors duration-500 ${EASE} hover:text-accent`}
          >
            <FormattedText {...title} />
          </Link>
        </h2>
        {(authors.length > 0 || typedAuthor || year) && (
          <p className="mt-2.5 font-serif text-sm text-muted-foreground">
            {authors.map((person, index) => (
              <span key={person.id}>
                <ParticipantLink
                  id={person.id}
                  className="hover:text-accent hover:underline underline-offset-2"
                >
                  {isAr ? person.nameAr || person.name : person.name}
                </ParticipantLink>
                {index < authors.length - 1 ? (isArabic ? "، " : ", ") : ""}
              </span>
            ))}
            {authors.length > 0 && typedAuthor && (isArabic ? " و" : " and ")}
            {typedAuthor}
            {(authors.length > 0 || typedAuthor) && year ? " · " : ""}
            {year}
          </p>
        )}
        {intro && (
          <p dir="auto" className="mt-4 text-sm leading-relaxed text-foreground/85">
            {intro}
          </p>
        )}
        {details.length > 0 && (
          <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-1.5 text-sm">
            {details.map(([label, value]) => (
              <div key={label} className="flex gap-2">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            to="/publications/books/$slug"
            params={{ slug }}
            hash={file?.mimeType === "application/pdf" ? BOOK_READER_ID : undefined}
            className={`inline-flex h-9 items-center gap-2 rounded-full border border-primary bg-primary px-5 text-sm text-primary-foreground transition-colors duration-500 ${EASE} hover:border-[color:var(--brand-magenta)] hover:bg-[color:var(--brand-magenta)]`}
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            {isArabic ? "اقرأ الكتاب" : "Read the book"}
          </Link>
          {fileUrl && (
            <DownloadMenu
              pill
              menuAt="end"
              buttonClass={`inline-flex h-9 items-center gap-2 rounded-full border border-foreground/30 px-5 text-sm text-primary transition-colors duration-500 ${EASE} hover:border-accent hover:text-accent`}
              fileUrl={fileUrl}
              fileName={file?.filename}
              fileMimeType={file?.mimeType}
              fileSize={file?.filesize}
              otherFormats={book.otherFormats}
              label={t("publications.download")}
            />
          )}
        </div>
      </div>
    </article>
  );
}

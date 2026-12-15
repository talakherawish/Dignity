import {
  mediaSrcSet,
  mediaUrl,
  populated,
  formatted,
  type ForumType,
  type PayloadParticipant,
  type PayloadPhoto,
} from "@/lib/payload";
import { mapPayloadParticipant, type Participant } from "@/lib/participants";

export type GalleryPhoto = {
  id: string;
  url: string;
  /** Smaller copies of `url` for the grid -- see mediaSrcSet. */
  srcSet?: string;
  /** Optional — an untitled photo simply shows no caption. */
  caption?: string;
  /** The caption's bold and italic, for showing it -- see FormattedText. */
  captionRich?: unknown;
  date?: string;
  width?: number;
  height?: number;
  /**
   * The Forums activity (seminar, roundtable, workshop, conference) this
   * photo is from, if one was linked in the admin. Shown in the lightbox as
   * a "Read more" button to that activity, already resolved to the visitor's
   * language by the caller.
   */
  activity?: { id: string; title: string; forumType?: ForumType };
  /**
   * People tagged in this photo, if any, each opening their profile card
   * over the photo, already resolved to the visitor's language by the
   * caller. Those placed in the admin carry `x`/`y` (percent of the photo)
   * and appear as Facebook-style tags on the photo itself; the rest are
   * listed under it.
   */
  people?: { id: string; name: string; x?: number; y?: number; profile: Participant }[];
};

/**
 * Turns a Photos collection document into what this gallery renders,
 * resolving its optional related-activity and tagged-people relations into
 * the visitor's language. Shared by the standalone Photos page and a
 * research entry's photos, which both draw from the same collection.
 */
export function toGalleryPhoto(photo: PayloadPhoto, lang: "en" | "ar"): GalleryPhoto {
  const caption = formatted(photo, "title", lang === "ar");

  const relatedActivity =
    typeof photo.relatedActivity === "object" && photo.relatedActivity
      ? photo.relatedActivity
      : undefined;
  const activity = relatedActivity
    ? {
        id: relatedActivity.id,
        title:
          lang === "ar"
            ? (relatedActivity.titleAr ?? relatedActivity.title)
            : relatedActivity.title,
        forumType: relatedActivity.forumType,
      }
    : undefined;

  const people = populated<PayloadParticipant>(photo.taggedParticipants).map((person) => ({
    id: person.id,
    name: lang === "ar" ? (person.nameAr ?? person.name) : person.name,
    profile: mapPayloadParticipant(person),
    ...photo.tagPositions?.[person.id],
  }));

  return {
    id: photo.id,
    url: mediaUrl(photo.image),
    srcSet: mediaSrcSet(photo.image),
    caption: caption.text || undefined,
    captionRich: caption.rich,
    date: photo.date,
    width: photo.image?.width,
    height: photo.image?.height,
    activity,
    people: people.length > 0 ? people : undefined,
  };
}

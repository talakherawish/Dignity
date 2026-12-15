import { mediaSrcSet, mediaUrl, roleLabel, type PayloadParticipant } from "@/lib/payload";
import type { ProfileLink } from "@/components/ProfileLinks";

/** A person as the profile card and the Working Group cards show them. */
export type Participant = {
  id: string;
  name: string;
  nameAr: string;
  title: string;
  titleAr: string;
  titleRich?: unknown;
  titleRichAr?: unknown;
  category: string;
  email: string;
  links: ProfileLink[];
  bio: string;
  bioAr: string;
  photo?: string;
  photoSrcSet?: string;
  /** Their full page's address, when they have one -- see FullPageLink. */
  pageSlug?: string;
};

export function mapPayloadParticipant(p: PayloadParticipant): Participant {
  const role = roleLabel(p.category);
  return {
    id: p.id,
    name: p.name,
    nameAr: p.nameAr ?? p.name,
    title: p.title ?? role.en,
    titleAr: p.titleAr ?? p.title ?? role.ar,
    // Formatting goes with whichever plain role is shown; the built-in role
    // label has none.
    titleRich: p.title ? p.titleRich : undefined,
    titleRichAr: p.titleAr ? p.titleRichAr : p.title ? p.titleRich : undefined,
    category: p.category,
    email: p.email ?? "",
    links: p.links ?? [],
    bio: p.bio ?? "",
    bioAr: p.bioAr ?? p.bio ?? "",
    photo: mediaUrl(p.photo) || undefined,
    photoSrcSet: mediaSrcSet(p.photo),
    pageSlug: p.hasFullPage && p.slug ? p.slug : undefined,
  };
}

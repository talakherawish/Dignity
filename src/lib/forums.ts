import { populated, type PayloadActivity, type PayloadParticipant } from "@/lib/payload";

/**
 * Whether an entry carries anything this block would render. Both views ask
 * before deciding an entry is worth opening: one whose only content is a
 * programme PDF still has something behind it.
 */
export function hasAdditionalInfo(item: PayloadActivity): boolean {
  return (
    populated<PayloadParticipant>(item.participants).length > 0 ||
    (item.attachments ?? []).some((attachment) => attachment.file?.url)
  );
}

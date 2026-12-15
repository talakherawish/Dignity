import { invert, uninvert } from "@/lib/citation";
import { fold } from "@/lib/keywords";

/**
 * The search, folded, in each form it can be written in a citation: as typed,
 * and -- for a name -- in the other order, since a citation leads with its
 * first author surname first ("John Smith" and "Smith, John" find each other).
 */
export function searchNeedles(query: string | undefined): string[] {
  const typed = query?.trim();
  if (!typed) return [];
  const forms = [typed, invert(typed, false), invert(typed, true), uninvert(typed)];
  return [...new Set(forms.map(fold))];
}

import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  Field,
  FieldHook,
  PayloadRequest,
  Validate,
} from 'payload'
import { MAX_HOME_NEWS_CAROUSEL, MAX_HOME_NEWS_HEADLINES } from '../lib/homepageLimits'

/**
 * The homepage's news, edited from inside any news entry.
 *
 * Site Settings -> Homepage holds the two lists the homepage shows -- the
 * photo carousel and the list of titles -- and stays the one place they are
 * stored. The entry's own Homepage section (the HomepagePlacement component)
 * shows both lists as they stand, with this entry marked, and lets the editor
 * add it, take others off, swap one for it or reorder them. Saving the entry
 * writes the edited lists back into Site Settings, so the two screens always
 * show the same thing. Nothing is stored on the entry itself (`virtual`).
 */

type Spot = 'withImage' | 'titleOnly'
type Picks = Record<Spot, string[]>

/**
 * The field's value. `changed` is set by the component on the first edit: an
 * untouched form sends back the lists as they were when it opened, and
 * writing those would undo anything changed in Site Settings since.
 */
export type HomepagePlacement = Picks & { changed?: boolean }

/** Stands in for an entry not saved yet, which has no id to put in a list. */
export const SELF = 'self'

const LIST_FIELD = { withImage: 'homeNewsCarousel', titleOnly: 'homeNewsHeadlines' } as const
const MAX: Record<Spot, number> = {
  withImage: MAX_HOME_NEWS_CAROUSEL,
  titleOnly: MAX_HOME_NEWS_HEADLINES,
}

const idOf = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : (value as { id?: string } | null)?.id

const ids = (list: unknown) =>
  (Array.isArray(list) ? list : []).map(idOf).filter((id): id is string => !!id)

/** The homepage's two news lists, read once per request. */
async function readPicks(req: PayloadRequest): Promise<Picks> {
  const cached = req.context.homepageNewsPicks as Picks | undefined
  if (cached) return cached
  const settings = await req.payload.findGlobal({ slug: 'site-settings', depth: 0, req })
  const picks = {
    withImage: ids(settings.homeNewsCarousel),
    titleOnly: ids(settings.homeNewsHeadlines),
  }
  req.context.homepageNewsPicks = picks
  return picks
}

/** Both lists as they stand, for the form. Only worked out for the admin. */
const readPlacement: FieldHook = async ({ req }) => {
  if (!req.user) return undefined
  const picks = await readPicks(req)
  return { withImage: [...picks.withImage], titleOnly: [...picks.titleOnly] }
}

function asPlacement(value: unknown): HomepagePlacement | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  return { withImage: ids(v.withImage), titleOnly: ids(v.titleOnly), changed: v.changed === true }
}

const checkPlacement: Validate = async (value, { data, id }) => {
  const placement = asPlacement(value)
  if (!placement?.changed) return true
  if (placement.withImage.length > MAX.withImage) {
    return `The photo carousel holds up to ${MAX.withImage} entries. Take one off first.`
  }
  if (placement.titleOnly.length > MAX.titleOnly) {
    return `The list of titles holds up to ${MAX.titleOnly} entries. Take one off first.`
  }
  const inCarousel =
    placement.withImage.includes(SELF) ||
    (id !== undefined && placement.withImage.includes(String(id)))
  if (inCarousel && !(data as { image?: unknown })?.image) {
    return 'Add a cover image first -- the photo carousel shows each entry with its image.'
  }
  return true
}

export const homepageFields: Field[] = [
  {
    name: 'homepagePlacement',
    type: 'json',
    virtual: true,
    label: 'Latest News on the Homepage',
    validate: checkPlacement,
    hooks: { afterRead: [readPlacement] },
    admin: {
      // Payload makes virtual fields read-only unless told otherwise.
      readOnly: false,
      components: { Field: '/components/admin/HomepagePlacement' },
    },
  },
]

/** Keeps only what Site Settings will accept: published, with an image for the carousel. */
async function cleanPicks(next: Picks, req: PayloadRequest): Promise<Picks> {
  const all = [...new Set([...next.withImage, ...next.titleOnly])]
  const { docs } = all.length
    ? await req.payload.find({
        collection: 'news',
        where: { id: { in: all }, _status: { equals: 'published' } },
        depth: 0,
        pagination: false,
        select: { image: true },
        req,
      })
    : { docs: [] }
  const published = new Map(docs.map((entry) => [entry.id, !!entry.image]))
  return {
    withImage: [...new Set(next.withImage)]
      .filter((id) => published.get(id) === true)
      .slice(0, MAX.withImage),
    titleOnly: [...new Set(next.titleOnly)]
      .filter((id) => published.has(id) && !next.withImage.includes(id))
      .slice(0, MAX.titleOnly),
  }
}

async function writePicks(picks: Picks, req: PayloadRequest) {
  await req.payload.updateGlobal({
    slug: 'site-settings',
    data: { [LIST_FIELD.withImage]: picks.withImage, [LIST_FIELD.titleOnly]: picks.titleOnly },
    depth: 0,
    req,
  })
  req.context.homepageNewsPicks = picks
}

/**
 * Writes the lists edited in the entry's Homepage section into Site Settings.
 * The entry itself only makes it on once it is published -- the homepage only
 * ever shows published entries -- so saving a draft applies the rest of the
 * changes and leaves it off until it is published.
 */
export const syncHomepagePlace: CollectionAfterChangeHook = async ({ doc, data, req }) => {
  const placement = asPlacement(data?.homepagePlacement)
  if (!placement?.changed) return doc

  const swap = (list: string[]) => list.map((id) => (id === SELF ? doc.id : id))
  const clean = await cleanPicks(
    { withImage: swap(placement.withImage), titleOnly: swap(placement.titleOnly) },
    req,
  )
  const current = await readPicks(req)
  if (JSON.stringify(clean) !== JSON.stringify(current)) await writePicks(clean, req)
  // Payload reads the saved entry (afterRead) before this hook runs, so the
  // form would otherwise get back the lists as they were before the save.
  return { ...doc, homepagePlacement: { withImage: clean.withImage, titleOnly: clean.titleOnly } }
}

/**
 * A deleted entry comes off the homepage too. Deleting several at once from
 * the list removes them all before this runs for each, so the lists are
 * cleaned of every entry that is gone, not just this one -- Site Settings
 * refuses to save a list that still names a deleted entry.
 */
export const removeFromHomepage: CollectionAfterDeleteHook = async ({ doc, req }) => {
  const current = await readPicks(req)
  if (!current.withImage.includes(doc.id) && !current.titleOnly.includes(doc.id)) return doc
  const clean = await cleanPicks(
    {
      withImage: current.withImage.filter((id) => id !== doc.id),
      titleOnly: current.titleOnly.filter((id) => id !== doc.id),
    },
    req,
  )
  await writePicks(clean, req)
  return doc
}

import type { CollectionConfig, CollectionSlug, Field } from 'payload'
import { mirrorLinksOnChange, mirrorLinksOnDelete } from '../hooks/syncResearchLinks'
import { singletonCreateAccess, singletonListView } from '../lib/singleton'
import { section } from '../lib/adminLayout'

/**
 * Task Force on AI, Idea Factory, and Windsor-Birzeit, each shaped like a
 * Research line: a title and its own write-up, plus the real
 * Forums/Publications items attached to it -- not freestanding items typed
 * fresh under either page, and not a field buried inside Forums/Publications
 * either. Each is its own collection (a sibling of Research/Forums under
 * Activities in the admin, not an entry inside Research's own list), holding
 * a single document the same way AboutPages.ts's two pages do -- edit the
 * one that's there rather than adding another.
 *
 * The outputs use the exact relationship+mirror pattern Research already
 * uses for its own (see OUTPUT_LINKS in Research.ts and
 * src/hooks/syncResearchLinks.ts), just collapsed into the two sections the
 * page shows -- Activities (relatedForums) and Publications (the other
 * seven combined) -- instead of Research's ten separate ones.
 */
const ACTIVITY_LINE_OUTPUTS = [
  { field: 'relatedForums', relationTo: 'forums' },
  { field: 'relatedBooks', relationTo: 'books' },
  { field: 'relatedPapers', relationTo: 'papers' },
  { field: 'relatedReports', relationTo: 'reports' },
  { field: 'relatedBrochures', relationTo: 'brochures' },
  { field: 'relatedTheses', relationTo: 'theses' },
  { field: 'relatedAudiovisual', relationTo: 'audiovisual' },
  { field: 'relatedPosters', relationTo: 'posters' },
] as const satisfies { field: string; relationTo: CollectionSlug }[]

type ImageDisplay = 'backdrop' | 'inline'

/** The featured-image settings show only while there is an image, set full screen. */
const hasImage = (data: Partial<Record<string, unknown>> | undefined) =>
  (Array.isArray(data?.images) && data.images.length > 0) || !!data?.image

const showAsBackdrop = (data: Partial<Record<string, unknown>> | undefined) =>
  hasImage(data) && data?.imageDisplay === 'backdrop'

/**
 * `imageDisplay` is the page's own default for how its featured image is
 * shown. A default here is not only for new documents: the Mongo adapter fills
 * it in when it reads one that has no value stored (see the long note on
 * hideFromWorkingGroupPage in Participants.ts), so the page that already
 * exists in each collection reads as this until an editor picks otherwise.
 */
function activityLineFields(imageDisplay: ImageDisplay, extraSections: Field[]): Field[] {
  return [
    section('Page', [
      {
        name: 'title',
        type: 'text',
        required: true,
        label: 'Title (English)',
      },
      {
        name: 'titleAr',
        type: 'text',
        label: 'Title (Arabic / العنوان بالعربية)',
        admin: { rtl: true },
      },
      {
        name: 'content',
        type: 'richText',
        label: 'Content (English)',
      },
      {
        name: 'contentAr',
        type: 'richText',
        label: 'Content (Arabic / المحتوى بالعربية)',
      },
      // Several images, shown one after another as a slow crossfade every five
      // seconds, in the order they are dragged into here. `image` below is the
      // field this replaced: kept, hidden, so a page saved before this still
      // shows its one image here and everything that reads `image` keeps
      // working, always holding the first of these.
      {
        name: 'images',
        type: 'upload',
        relationTo: 'media',
        hasMany: true,
        label: 'Featured Images',
        admin: {
          description:
            'One image, or several to show as a slideshow that fades to the next every 5 seconds. Drag to change their order; the first is shown first.',
        },
        hooks: {
          // A page saved before this field existed has only `image`: show it here.
          afterRead: [
            ({ value, siblingData }) =>
              Array.isArray(value) && value.length > 0
                ? value
                : siblingData?.image
                  ? [siblingData.image]
                  : value,
          ],
        },
      },
      {
        name: 'image',
        type: 'upload',
        relationTo: 'media',
        label: 'Featured Image',
        admin: { hidden: true },
        hooks: {
          // Always the first of Featured Images, or none when they are cleared.
          beforeChange: [
            ({ value, siblingData }) => {
              const images = siblingData?.images
              if (!Array.isArray(images)) return value
              const first = images[0]
              return first ? (typeof first === 'object' ? first.id : first) : null
            },
          ],
        },
      },
      // How the page's top looks -- see BackdropHero in the website's
      // PageLayout.tsx, which reads these four.
      {
        name: 'imageDisplay',
        type: 'radio',
        label: 'How the featured image is shown',
        defaultValue: imageDisplay,
        options: [
          { label: 'Full screen behind the title', value: 'backdrop' },
          { label: 'Above the write-up', value: 'inline' },
        ],
        admin: {
          layout: 'horizontal',
          condition: hasImage,
          description:
            'Full screen: the image fills the screen under the menu with the title over its lower edge, and can zoom out slowly as the page opens.',
        },
      },
      {
        type: 'row',
        fields: [
          {
            name: 'imageZoom',
            type: 'checkbox',
            label: 'Slow zoom',
            defaultValue: true,
            admin: {
              width: '25%',
              condition: showAsBackdrop,
              description: 'Starts slightly enlarged and settles over 20 seconds.',
            },
          },
          {
            name: 'imageFocus',
            type: 'select',
            label: 'Keep in view',
            defaultValue: 'center',
            options: [
              { label: 'Centre', value: 'center' },
              { label: 'Top', value: 'top' },
              { label: 'Bottom', value: 'bottom' },
            ],
            admin: {
              width: '35%',
              condition: showAsBackdrop,
              description: 'The part of the image kept on screen when it is cropped to fit.',
            },
          },
          {
            name: 'imageShade',
            type: 'select',
            label: 'Darkening behind the title',
            defaultValue: 'medium',
            options: [
              { label: 'Light', value: 'light' },
              { label: 'Medium', value: 'medium' },
              { label: 'Dark', value: 'dark' },
            ],
            admin: {
              width: '40%',
              condition: showAsBackdrop,
              description: 'Darker keeps the white title readable over a bright image.',
            },
          },
        ],
      },
    ]),
    section('Linked Activities and Publications', [
      // The outputs, shown on the page beneath the write-up. Each points at the
      // collection that already holds those items, so nothing is duplicated --
      // an item is uploaded once (under Forums or a Publications type) and
      // attached here, same as Research's own related* fields.
      {
        name: 'relatedForums',
        type: 'relationship',
        relationTo: 'forums',
        hasMany: true,
        label: 'Activities (Forums)',
        admin: {
          description:
            "Seminars, roundtables, workshops, and conferences related to this. Shown under this page's Activities section.",
        },
      },
      {
        name: 'relatedBooks',
        type: 'relationship',
        relationTo: 'books',
        hasMany: true,
        label: 'Books',
      },
      {
        name: 'relatedPapers',
        type: 'relationship',
        relationTo: 'papers',
        hasMany: true,
        label: 'Papers',
      },
      {
        name: 'relatedReports',
        type: 'relationship',
        relationTo: 'reports',
        hasMany: true,
        label: 'Reports',
      },
      {
        name: 'relatedBrochures',
        type: 'relationship',
        relationTo: 'brochures',
        hasMany: true,
        label: 'Brochures',
      },
      {
        name: 'relatedTheses',
        type: 'relationship',
        relationTo: 'theses',
        hasMany: true,
        label: 'Theses',
      },
      {
        name: 'relatedAudiovisual',
        type: 'relationship',
        relationTo: 'audiovisual',
        hasMany: true,
        label: 'Audiovisual',
      },
      {
        name: 'relatedPosters',
        type: 'relationship',
        relationTo: 'posters',
        hasMany: true,
        label: 'Posters',
      },
    ]),
    ...extraSections,
  ]
}

/**
 * Idea Factory's own copy of the Forums page: forums picked here are listed
 * the way /activities/forums lists them (type filters, dated ledger) rather
 * than as the Activities poster wall. A plain pick, not mirrored onto the
 * forum the way relatedForums is: it is chosen from this page only.
 */
const FORUMS_LEDGER_SECTION: Field = section('Forums and Convenings', [
  {
    name: 'forumsLedger',
    type: 'relationship',
    relationTo: 'forums',
    hasMany: true,
    label: 'Forums and Convenings',
    admin: {
      description:
        'Pick any forums to list on this page exactly as the Forums page lists them, newest first. Separate from Activities above.',
    },
  },
])

/**
 * The people on this page, shown as its Working Group: the last section under
 * the outputs, one card per person in the order picked -- the same field and
 * the same cards as a Research line's Working Group (`team` in Research.ts).
 */
const WORKING_GROUP_SECTION: Field = section('Working Group', [
  {
    name: 'team',
    type: 'relationship',
    relationTo: 'participants',
    hasMany: true,
    label: 'Working Group members',
    admin: {
      description:
        'Pick people from About the Dignity Initiative → Working Group. Drag to change the order they appear in. Shown last on the page, under Working Group; clicking a card opens their profile.',
    },
  },
])

/**
 * `mirrorField` is the field on Forums/Books/Papers/.../Posters that mirrors
 * this collection's `related*` fields back -- see the matching field added
 * to Forums.ts and to Publications.ts's shared field factory.
 */
function activityLineCollection(
  slug: string,
  singular: string,
  plural: string,
  mirrorField: string,
  imageDisplay: ImageDisplay,
  extraSections: Field[] = [],
): CollectionConfig {
  return {
    slug,
    labels: { singular, plural },
    admin: {
      group: 'Activities',
      useAsTitle: 'title',
      defaultColumns: ['title', 'status', 'updatedAt'],
      components: { views: { list: singletonListView } },
    },
    versions: {
      drafts: true,
    },
    hooks: {
      afterChange: ACTIVITY_LINE_OUTPUTS.map(({ field, relationTo }) =>
        mirrorLinksOnChange({ field, relationTo, mirrorField }),
      ),
      afterDelete: ACTIVITY_LINE_OUTPUTS.map(({ relationTo }) =>
        mirrorLinksOnDelete({ relationTo, mirrorField }),
      ),
    },
    access: {
      read: ({ req }) => {
        if (req.user) return true
        return { _status: { equals: 'published' } }
      },
      create: singletonCreateAccess(slug),
      update: ({ req }) => !!req.user,
      delete: ({ req }) => !!req.user,
    },
    fields: activityLineFields(imageDisplay, extraSections),
  }
}

export const TaskForceAI = activityLineCollection(
  'task-force-ai',
  'Task Force on AI',
  'Task Force on AI',
  'taskForceAILines',
  'inline',
  [WORKING_GROUP_SECTION],
)

export const IdeaFactory = activityLineCollection(
  'idea-factory',
  'Idea Factory',
  'Idea Factory',
  'ideaFactoryLines',
  'backdrop',
  [FORUMS_LEDGER_SECTION],
)

export const WindsorBirzeit = activityLineCollection(
  'windsor-birzeit',
  'The Windsor Birzeit Dignity Initiative',
  'The Windsor Birzeit Dignity Initiative',
  'windsorBirzeitLines',
  'backdrop',
)

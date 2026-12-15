import type { CollectionConfig } from 'payload'
import { mirrorLinksOnChange, mirrorLinksOnDelete } from '../hooks/syncResearchLinks'
import { toSlug } from '../lib/slug'
import { section } from '../lib/adminLayout'

/** Every output type a research line can list, and the field each mirrors on the other side. */
const OUTPUT_LINKS = [
  { field: 'relatedBooks', relationTo: 'books' },
  { field: 'relatedPapers', relationTo: 'papers' },
  { field: 'relatedReports', relationTo: 'reports' },
  { field: 'relatedBrochures', relationTo: 'brochures' },
  { field: 'relatedTheses', relationTo: 'theses' },
  { field: 'relatedAudiovisual', relationTo: 'audiovisual' },
  { field: 'relatedPosters', relationTo: 'posters' },
  { field: 'relatedClippings', relationTo: 'clippings' },
  { field: 'relatedPhotos', relationTo: 'photos' },
  { field: 'relatedForums', relationTo: 'forums' },
] as const

export const Research: CollectionConfig = {
  slug: 'research',
  admin: {
    group: 'Activities',
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'status', 'updatedAt'],
  },
  versions: {
    drafts: true,
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        // The slug is the entry's URL, so editors never have to think about it —
        // it's derived from the English title unless someone has set one by hand.
        if (data && !data.slug && typeof data.title === 'string') {
          data.slug = toSlug(data.title)
        }
        return data
      },
    ],
    // Keeps each `related*` field in sync with the matching output's own
    // `researchLines` field -- see src/hooks/syncResearchLinks.ts. Editors can
    // attach an output from either this page or the output's own page.
    afterChange: OUTPUT_LINKS.map(({ field, relationTo }) =>
      mirrorLinksOnChange({ field, relationTo, mirrorField: 'researchLines' }),
    ),
    afterDelete: OUTPUT_LINKS.map(({ relationTo }) =>
      mirrorLinksOnDelete({ relationTo, mirrorField: 'researchLines' }),
    ),
  },
  access: {
    read: ({ req }) => {
      if (req.user) return true
      return { _status: { equals: 'published' } }
    },
    create: ({ req }) => !!req.user,
    update: ({ req }) => !!req.user,
    delete: ({ req }) => !!req.user,
  },
  fields: [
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
      {
        name: 'image',
        type: 'upload',
        relationTo: 'media',
        label: 'Featured Image',
      },
    ]),
    {
      name: 'slug',
      type: 'text',
      unique: true,
      index: true,
      label: 'Page address',
      admin: {
        position: 'sidebar',
        description:
          "Filled in automatically from the English title. It is the end of this entry's web address, so changing it after the page has been shared will break the old link.",
      },
    },
    section('Working Group', [
      // Shown on the research line's page as the last group under Outputs,
      // headed Working Group, one card per person in the order picked here. Anyone in the
      // Working Group list can be picked, including people kept off the public
      // Working Group page.
      {
        name: 'team',
        type: 'relationship',
        relationTo: 'participants',
        hasMany: true,
        label: 'Working Group on this research line',
        admin: {
          description:
            'Pick people from About the Dignity Initiative → Working Group. Drag to change the order they appear in. Clicking a card on the website opens their profile.',
        },
      },
    ]),
    section('Linked Outputs', [
      // The outputs of a research area, shown on its page beneath the write-up.
      // Each points at the collection that already holds those items, so nothing
      // is duplicated — an item is uploaded once and attached wherever it belongs.
      {
        name: 'relatedBooks',
        type: 'relationship',
        relationTo: 'books',
        hasMany: true,
        label: 'Books from this research',
        admin: {
          description: 'Select existing books or add new ones.',
        },
      },
      {
        name: 'relatedPapers',
        type: 'relationship',
        relationTo: 'papers',
        hasMany: true,
        label: 'Papers from this research',
      },
      {
        name: 'relatedReports',
        type: 'relationship',
        relationTo: 'reports',
        hasMany: true,
        label: 'Reports from this research',
      },
      {
        name: 'relatedBrochures',
        type: 'relationship',
        relationTo: 'brochures',
        hasMany: true,
        label: 'Brochures from this research',
      },
      {
        name: 'relatedTheses',
        type: 'relationship',
        relationTo: 'theses',
        hasMany: true,
        label: 'Theses from this research',
      },
      {
        name: 'relatedAudiovisual',
        type: 'relationship',
        relationTo: 'audiovisual',
        hasMany: true,
        label: 'Audiovisual from this research',
      },
      {
        name: 'relatedPosters',
        type: 'relationship',
        relationTo: 'posters',
        hasMany: true,
        label: 'Posters from this research',
      },
      {
        name: 'relatedClippings',
        type: 'relationship',
        relationTo: 'clippings',
        hasMany: true,
        label: 'Press clippings about this research',
      },
      {
        name: 'relatedPhotos',
        type: 'relationship',
        relationTo: 'photos',
        hasMany: true,
        label: 'Photos from this research',
      },
      {
        name: 'relatedForums',
        type: 'relationship',
        relationTo: 'forums',
        hasMany: true,
        label: 'Forums from this research',
        admin: {
          description:
            'Seminars, roundtables, workshops, and conferences that came out of this research.',
        },
      },
    ]),
  ],
}

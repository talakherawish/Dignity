'use client'
import { useEffect, useState } from 'react'
import { useConfig, useDocumentInfo, useField, useFormFields } from '@payloadcms/ui'
import { MAX_HOME_NEWS_CAROUSEL, MAX_HOME_NEWS_HEADLINES } from '../../lib/homepageLimits'

type Spot = 'withImage' | 'titleOnly'
type Placement = { withImage: string[]; titleOnly: string[]; changed?: boolean }
type Entry = { title: string; thumb: string | null; published: boolean }

/** Stands in for this entry before it is saved -- see SELF in hooks/newsHomepage.ts. */
const SELF = 'self'

const MAX: Record<Spot, number> = {
  withImage: MAX_HOME_NEWS_CAROUSEL,
  titleOnly: MAX_HOME_NEWS_HEADLINES,
}
const NAME: Record<Spot, string> = {
  withImage: 'Photo carousel',
  titleOnly: 'List of titles',
}
const OTHER: Record<Spot, Spot> = { withImage: 'titleOnly', titleOnly: 'withImage' }

const idOf = (value: unknown): string | null => {
  if (value && typeof value === 'object' && 'id' in value) return String(value.id)
  return value ? String(value) : null
}

type Media = { url?: string | null; sizes?: { small?: { url?: string | null } } } | null
const thumbOf = (media: Media) => media?.sizes?.small?.url || media?.url || null

/**
 * The Homepage section of a news entry: both of the homepage's news lists as
 * they stand -- the photo carousel and the list of titles -- in order, with
 * this entry marked. From here the editor can put this entry on either list
 * (swapping it for one already there when the list is full), take any entry
 * off, move this one between lists and reorder. The edited lists are saved to
 * Site Settings -> Homepage along with the entry (see syncHomepagePlace).
 */
export default function HomepagePlacement({ path }: { path: string }) {
  const { value, setValue, showError, errorMessage } = useField<Placement | null>({ path })
  const { id, hasPublishedDoc } = useDocumentInfo()
  const title = useFormFields(([fields]) => fields.title?.value as string | undefined)
  const imageId = useFormFields(([fields]) => idOf(fields.image?.value))
  const {
    config: { serverURL, routes },
  } = useConfig()
  const api = `${serverURL ?? ''}${routes.api}`

  const self = id ? String(id) : SELF
  const lists: Placement = {
    withImage: Array.isArray(value?.withImage) ? value.withImage : [],
    titleOnly: Array.isArray(value?.titleOnly) ? value.titleOnly : [],
  }
  const where: Spot | null = lists.withImage.includes(self)
    ? 'withImage'
    : lists.titleOnly.includes(self)
      ? 'titleOnly'
      : null

  // Title and thumbnail of every other entry on the lists.
  const othersKey = [...lists.withImage, ...lists.titleOnly]
    .filter((pick) => pick !== self && pick !== SELF)
    .sort()
    .join(',')
  const [entries, setEntries] = useState<Record<string, Entry>>({})
  useEffect(() => {
    if (!othersKey) return
    let cancelled = false
    fetch(
      `${api}/news?where[id][in]=${encodeURIComponent(othersKey)}&depth=1&limit=50&select[title]=true&select[titleAr]=true&select[image]=true&select[_status]=true`,
      { credentials: 'include' },
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.docs) return
        const found: Record<string, Entry> = {}
        for (const doc of data.docs) {
          found[String(doc.id)] = {
            title: doc.title || doc.titleAr || 'Untitled',
            thumb: thumbOf(doc.image),
            published: doc._status === 'published',
          }
        }
        setEntries((prev) => ({ ...prev, ...found }))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [api, othersKey])

  // This entry's own thumbnail, from the image picked on the form right now.
  const [fetchedThumb, setFetchedThumb] = useState<{ id: string; url: string | null } | null>(null)
  const selfThumb = imageId && fetchedThumb?.id === imageId ? fetchedThumb.url : null
  useEffect(() => {
    if (!imageId) return
    let cancelled = false
    fetch(`${api}/media/${imageId}?depth=0`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((doc) => !cancelled && setFetchedThumb({ id: imageId, url: thumbOf(doc) }))
      .catch(() => !cancelled && setFetchedThumb({ id: imageId, url: null }))
    return () => {
      cancelled = true
    }
  }, [api, imageId])

  // Adding to a full list asks which entry this one takes the place of.
  const [replacing, setReplacing] = useState<Spot | null>(null)

  const commit = (next: Omit<Placement, 'changed'>) => {
    setReplacing(null)
    setValue({ ...next, changed: true })
  }
  const without = (list: string[]) => list.filter((pick) => pick !== self)

  const add = (spot: Spot) => {
    if (lists[spot].length >= MAX[spot]) return setReplacing(spot)
    commit({
      ...lists,
      [spot]: [...without(lists[spot]), self],
      [OTHER[spot]]: without(lists[OTHER[spot]]),
    } as Placement)
  }
  const replace = (spot: Spot, victim: string) =>
    commit({
      ...lists,
      [spot]: without(lists[spot]).map((pick) => (pick === victim ? self : pick)),
      [OTHER[spot]]: without(lists[OTHER[spot]]),
    } as Placement)
  const remove = (spot: Spot, pick: string) =>
    commit({ ...lists, [spot]: lists[spot].filter((p) => p !== pick) })
  const move = (spot: Spot, from: number, to: number) => {
    const list = [...lists[spot]]
    if (to < 0 || to >= list.length) return
    ;[list[from], list[to]] = [list[to], list[from]]
    commit({ ...lists, [spot]: list })
  }

  const info = (pick: string): Entry =>
    pick === self
      ? { title: title || 'This entry', thumb: selfThumb, published: Boolean(hasPublishedDoc) }
      : (entries[pick] ?? { title: '…', thumb: null, published: true })

  const muted = { color: 'var(--theme-elevation-500)', fontSize: 13, margin: 0 }
  const button = (primary = false): React.CSSProperties => ({
    cursor: 'pointer',
    fontSize: 13,
    padding: '6px 12px',
    borderRadius: 4,
    border: `1px solid ${primary ? 'var(--theme-success-500)' : 'var(--theme-elevation-200)'}`,
    background: primary ? 'var(--theme-success-100)' : 'var(--theme-elevation-50)',
    color: 'var(--theme-text)',
  })
  const iconButton: React.CSSProperties = {
    all: 'unset',
    cursor: 'pointer',
    width: 24,
    height: 24,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    color: 'var(--theme-elevation-600)',
  }

  const status = where
    ? `This entry is on the homepage: ${NAME[where].toLowerCase()}, position ${lists[where].indexOf(self) + 1}.`
    : 'This entry is not on the homepage.'

  const column = (spot: Spot) => {
    const list = lists[spot]
    const isReplacing = replacing === spot
    return (
      <div
        style={{
          flex: '1 1 320px',
          border: '1px solid var(--theme-elevation-150)',
          borderRadius: 6,
          padding: 12,
          background: 'var(--theme-elevation-0)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <strong style={{ fontSize: 14 }}>{NAME[spot]}</strong>
          <span style={muted}>
            {list.length} of {MAX[spot]}
          </span>
        </div>
        {isReplacing && (
          <div
            style={{
              ...muted,
              color: 'var(--theme-text)',
              background: 'var(--theme-warning-100)',
              border: '1px solid var(--theme-warning-400)',
              borderRadius: 4,
              padding: '8px 10px',
              marginBottom: 8,
            }}
          >
            The {NAME[spot].toLowerCase()} is full. Choose which entry this one replaces, or{' '}
            <button
              type="button"
              onClick={() => setReplacing(null)}
              style={{ all: 'unset', cursor: 'pointer', textDecoration: 'underline' }}
            >
              cancel
            </button>
            .
          </div>
        )}
        {list.length === 0 ? (
          <p style={muted}>
            Nothing picked. The homepage fills this side with the newest entries
            {spot === 'withImage' ? ' that have a cover image' : ''}.
          </p>
        ) : (
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {list.map((pick, index) => {
              const entry = info(pick)
              const mine = pick === self
              return (
                <li
                  key={pick}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 8px',
                    marginBottom: 4,
                    borderRadius: 4,
                    background: mine ? 'var(--theme-success-100)' : 'var(--theme-elevation-50)',
                    border: `1px solid ${mine ? 'var(--theme-success-400)' : 'transparent'}`,
                  }}
                >
                  <span style={{ ...muted, width: 18, textAlign: 'right' }}>{index + 1}</span>
                  {spot === 'withImage' && (
                    <span
                      style={{
                        width: 44,
                        height: 30,
                        flexShrink: 0,
                        borderRadius: 3,
                        background: 'var(--theme-elevation-150)',
                        backgroundImage: entry.thumb ? `url("${entry.thumb}")` : undefined,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }}
                    />
                  )}
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.3 }}>
                    <span
                      style={{
                        display: 'block',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={entry.title}
                    >
                      {entry.title}
                    </span>
                    {mine && (
                      <span style={{ ...muted, fontSize: 11 }}>
                        This entry{!entry.published ? ' -- goes on when you publish' : ''}
                      </span>
                    )}
                    {!mine && !entry.published && (
                      <span style={{ ...muted, fontSize: 11 }}>
                        Not published -- will be dropped
                      </span>
                    )}
                  </span>
                  {isReplacing ? (
                    <button type="button" onClick={() => replace(spot, pick)} style={button(true)}>
                      Replace
                    </button>
                  ) : (
                    <span style={{ display: 'inline-flex', gap: 2 }}>
                      <button
                        type="button"
                        onClick={() => move(spot, index, index - 1)}
                        disabled={index === 0}
                        aria-label="Move up"
                        title="Move up"
                        style={{ ...iconButton, opacity: index === 0 ? 0.3 : 1 }}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => move(spot, index, index + 1)}
                        disabled={index === list.length - 1}
                        aria-label="Move down"
                        title="Move down"
                        style={{ ...iconButton, opacity: index === list.length - 1 ? 0.3 : 1 }}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(spot, pick)}
                        aria-label="Take off the homepage"
                        title="Take off the homepage"
                        style={iconButton}
                      >
                        ×
                      </button>
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </div>
    )
  }

  return (
    <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
      <label className="field-label">Latest News on the Homepage</label>
      <p style={{ ...muted, color: 'var(--theme-text)', marginBottom: 8 }}>{status}</p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {where !== 'withImage' && (
          <button
            type="button"
            onClick={() => add('withImage')}
            disabled={!imageId}
            title={!imageId ? 'Add a cover image first' : undefined}
            style={{
              ...button(),
              opacity: imageId ? 1 : 0.5,
              cursor: imageId ? 'pointer' : 'not-allowed',
            }}
          >
            {where ? 'Move to the photo carousel' : '+ Add to the photo carousel'}
          </button>
        )}
        {where !== 'titleOnly' && (
          <button type="button" onClick={() => add('titleOnly')} style={button()}>
            {where ? 'Move to the list of titles' : '+ Add to the list of titles'}
          </button>
        )}
        {where && (
          <button type="button" onClick={() => remove(where, self)} style={button()}>
            Take this entry off the homepage
          </button>
        )}
      </div>
      {!imageId && where !== 'withImage' && (
        <p style={{ ...muted, marginBottom: 12 }}>
          The photo carousel needs a cover image -- add one above to put this entry there.
        </p>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {column('withImage')}
        {column('titleOnly')}
      </div>

      {showError && errorMessage && (
        <p style={{ ...muted, color: 'var(--theme-error-500)', marginTop: 8 }}>{errorMessage}</p>
      )}
      <p style={{ ...muted, marginTop: 8 }}>
        {value?.changed
          ? 'Changes to the homepage are applied when you save this entry.'
          : 'These are the lists in Site Settings → Homepage. Changes made here are applied when you save this entry.'}
        {!hasPublishedDoc &&
          ' This entry is not published yet: click Publish to put it on the homepage. Saving it as a draft applies your other changes and leaves it off.'}
      </p>
    </div>
  )
}

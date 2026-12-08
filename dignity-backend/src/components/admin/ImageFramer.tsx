'use client'
import { useEffect, useRef, useState } from 'react'
import { useConfig, useField, useFormFields } from '@payloadcms/ui'
import { MAX_HOME_NEWS_HEADLINES } from '../../lib/homepageLimits'

/**
 * Where the cover image sits in one of the frames the website crops it to:
 * the point to keep in view (x, y as % of the picture) and how far to zoom
 * in. The site draws it with object-position and a scale around that same
 * point -- see coverFrames in the website's src/data/articles.ts.
 */
type Spot = { x: number; y: number; zoom: number }

/** The three places the cover is cropped, each positioned on its own. */
type View = 'desktop' | 'phone' | 'page'
type Frames = Record<View, Spot>

const CENTRE: Spot = { x: 50, y: 50, zoom: 1 }
const MAX_ZOOM = 4

const VIEWS: { key: View; label: string }[] = [
  { key: 'desktop', label: 'Homepage, computer' },
  { key: 'phone', label: 'Homepage, phone' },
  { key: 'page', label: 'News & Announcements page' },
]

const idOf = (value: unknown): string | null => {
  if (value && typeof value === 'object' && 'id' in value) return String(value.id)
  return value ? String(value) : null
}

function asSpot(value: unknown): Spot {
  if (!value || typeof value !== 'object') return CENTRE
  const v = value as Partial<Spot>
  const num = (n: unknown, fallback: number) =>
    typeof n === 'number' && isFinite(n) ? n : fallback
  return { x: num(v.x, 50), y: num(v.y, 50), zoom: Math.max(1, num(v.zoom, 1)) }
}

/** Reads the stored value; an older single position applies to all three. */
function asFrames(value: unknown): Frames {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  if ('x' in v) {
    const one = asSpot(v)
    return { desktop: one, phone: one, page: one }
  }
  return { desktop: asSpot(v.desktop), phone: asSpot(v.phone), page: asSpot(v.page) }
}

/**
 * The shape of each frame, width over height. The homepage carousel on a
 * computer shares its row with the list of titles and takes more of it the
 * fewer titles there are -- the same split as newsColumns in the website's
 * routes/index.tsx -- on a typical 1440 x 900 screen.
 */
function ratioOf(view: View, titles: number): number {
  if (view === 'phone') return 343 / 288
  if (view === 'page') return 21 / 9
  const height = 669
  const row = 1376 - 48
  if (titles >= 4) return row / 2 / height
  if (titles === 3) return (row * 3) / 5 / height
  return (row * 2) / 3 / height
}

type Rect = { left: number; top: number; w: number; h: number }

/** The biggest rectangle of this shape that fits in the picture: what zoom 1 shows. */
function fullSize(W: number, H: number, ratio: number) {
  return W / H > ratio ? { w: H * ratio, h: H } : { w: W, h: W / ratio }
}

/**
 * The part of the picture a spot shows, in picture pixels. With object-fit:
 * cover, object-position x% and a scale z around that same x%, the frame
 * shows a box 1/z the size of the zoom-1 box, whose left edge sits x% of the
 * way across the room left over -- and the same for y.
 */
function toRect(spot: Spot, W: number, H: number, ratio: number): Rect {
  const full = fullSize(W, H, ratio)
  const w = full.w / spot.zoom
  const h = full.h / spot.zoom
  return { left: (spot.x / 100) * (W - w), top: (spot.y / 100) * (H - h), w, h }
}

function toSpot(rect: Rect, W: number, H: number, ratio: number): Spot {
  const full = fullSize(W, H, ratio)
  const round = (n: number) => Math.round(n * 10) / 10
  const share = (offset: number, room: number) => (room > 0.5 ? round((offset / room) * 100) : 50)
  return {
    x: Math.min(100, Math.max(0, share(rect.left, W - rect.w))),
    y: Math.min(100, Math.max(0, share(rect.top, H - rect.h))),
    zoom: Math.round((full.w / rect.w) * 100) / 100,
  }
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** The crop as the site shows it, small -- one per place. */
function Preview({
  src,
  ratio,
  spot,
  label,
  selected,
  onSelect,
}: {
  src: string
  ratio: number
  spot: Spot
  label: string
  selected: boolean
  onSelect: () => void
}) {
  const height = 110
  return (
    <button
      type="button"
      onClick={onSelect}
      style={{
        all: 'unset',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: 6,
        borderRadius: 6,
        border: `2px solid ${selected ? 'var(--theme-success-500)' : 'transparent'}`,
        background: selected ? 'var(--theme-success-50, var(--theme-elevation-50))' : undefined,
      }}
    >
      <span
        style={{
          position: 'relative',
          display: 'block',
          width: Math.round(height * ratio),
          height,
          overflow: 'hidden',
          borderRadius: 3,
          background: 'var(--theme-elevation-100)',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: `${spot.x}% ${spot.y}%`,
            transform: `scale(${spot.zoom})`,
            transformOrigin: `${spot.x}% ${spot.y}%`,
          }}
        />
      </span>
      <span style={{ fontSize: 12, color: 'var(--theme-elevation-600)' }}>
        {label}
        {selected ? ' (editing)' : ''}
      </span>
    </button>
  )
}

type Drag = {
  mode: 'move' | 'nw' | 'ne' | 'sw' | 'se'
  x: number
  y: number
  rect: Rect
}

const HANDLE = 14
const CORNERS = ['nw', 'ne', 'sw', 'se'] as const

/**
 * The whole picture with the frame on it, Instagram-style: everything outside
 * the frame is shaded, so it's plain what will be cut off. Drag the frame to
 * move it; drag a corner to make it smaller (zoom in) or bigger (zoom out).
 */
function Cropper({
  src,
  natural,
  ratio,
  spot,
  onChange,
}: {
  src: string
  natural: { w: number; h: number }
  ratio: number
  spot: Spot
  onChange: (spot: Spot) => void
}) {
  const { w: W, h: H } = natural
  const scale = Math.min(640 / W, 400 / H)
  const rect = toRect(spot, W, H, ratio)
  const full = fullSize(W, H, ratio)
  const drag = useRef<Drag | null>(null)
  const [moving, setMoving] = useState(false)

  const start = (mode: Drag['mode'], event: React.PointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    drag.current = { mode, x: event.clientX, y: event.clientY, rect }
    setMoving(mode === 'move')
  }

  const move = (event: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = (event.clientX - d.x) / scale
    const dy = (event.clientY - d.y) / scale
    const r = d.rect
    if (d.mode === 'move') {
      const left = clamp(r.left + dx, 0, W - r.w)
      const top = clamp(r.top + dy, 0, H - r.h)
      onChange(toSpot({ ...r, left, top }, W, H, ratio))
      return
    }
    // A corner: the opposite corner stays put and the frame keeps its shape.
    const east = d.mode.endsWith('e')
    const south = d.mode.startsWith('s')
    const anchorX = east ? r.left : r.left + r.w
    const anchorY = south ? r.top : r.top + r.h
    const grow = Math.max((east ? dx : -dx) / r.w, (south ? dy : -dy) / r.h)
    // Room to grow towards the corner being dragged, so the frame never leaves the picture.
    const roomW = east ? W - anchorX : anchorX
    const roomH = south ? H - anchorY : anchorY
    const maxW = Math.min(full.w, roomW, roomH * ratio)
    const w = clamp(r.w * (1 + grow), full.w / MAX_ZOOM, Math.max(maxW, full.w / MAX_ZOOM))
    const h = w / ratio
    const left = clamp(east ? anchorX : anchorX - w, 0, W - w)
    const top = clamp(south ? anchorY : anchorY - h, 0, H - h)
    onChange(toSpot({ left, top, w, h }, W, H, ratio))
  }

  const end = () => {
    drag.current = null
    setMoving(false)
  }

  const box = {
    left: rect.left * scale,
    top: rect.top * scale,
    width: rect.w * scale,
    height: rect.h * scale,
  }

  return (
    <div
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      style={{
        position: 'relative',
        width: W * scale,
        height: H * scale,
        overflow: 'hidden',
        borderRadius: 4,
        userSelect: 'none',
        touchAction: 'none',
        background: 'var(--theme-elevation-100)',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        draggable={false}
        style={{ display: 'block', width: '100%', height: '100%', pointerEvents: 'none' }}
      />
      <div
        onPointerDown={(event) => start('move', event)}
        title="Drag to move the frame"
        style={{
          position: 'absolute',
          ...box,
          cursor: moving ? 'grabbing' : 'grab',
          outline: '2px solid #fff',
          // The shade over everything outside the frame.
          boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
          backgroundImage:
            'linear-gradient(to right, transparent calc(33.33% - 0.5px), rgba(255,255,255,.45) calc(33.33% - 0.5px), rgba(255,255,255,.45) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px), transparent calc(66.66% - 0.5px), rgba(255,255,255,.45) calc(66.66% - 0.5px), rgba(255,255,255,.45) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px)), linear-gradient(to bottom, transparent calc(33.33% - 0.5px), rgba(255,255,255,.45) calc(33.33% - 0.5px), rgba(255,255,255,.45) calc(33.33% + 0.5px), transparent calc(33.33% + 0.5px), transparent calc(66.66% - 0.5px), rgba(255,255,255,.45) calc(66.66% - 0.5px), rgba(255,255,255,.45) calc(66.66% + 0.5px), transparent calc(66.66% + 0.5px))',
        }}
      >
        {CORNERS.map((corner) => (
          <span
            key={corner}
            onPointerDown={(event) => start(corner, event)}
            title="Drag to resize the frame"
            style={{
              position: 'absolute',
              width: HANDLE,
              height: HANDLE,
              background: '#fff',
              borderRadius: 2,
              boxShadow: '0 0 0 1px rgba(0,0,0,.35)',
              cursor: corner === 'nw' || corner === 'se' ? 'nwse-resize' : 'nesw-resize',
              [corner.startsWith('n') ? 'top' : 'bottom']: -HANDLE / 2,
              [corner.endsWith('w') ? 'left' : 'right']: -HANDLE / 2,
            }}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Instagram-style positioning for a news entry's cover image, separately for
 * each place the website crops it: the homepage carousel on a computer and on
 * a phone, and the News & Announcements page. Pick a place, then move and
 * resize its frame on the whole picture.
 */
export default function ImageFramer({ path }: { path: string }) {
  const { value, setValue } = useField<Partial<Frames> | null>({ path })
  const imageId = useFormFields(([fields]) => idOf(fields.image?.value))
  const titles = useFormFields(([fields]) => {
    const placement = fields.homepagePlacement?.value as { titleOnly?: unknown[] } | undefined
    const picked = Array.isArray(placement?.titleOnly) ? placement.titleOnly.length : 0
    // Nothing picked: the homepage fills the list with the newest entries.
    return picked || MAX_HOME_NEWS_HEADLINES
  })
  const {
    config: { serverURL, routes },
  } = useConfig()
  const api = `${serverURL ?? ''}${routes.api}`

  // The picture loaded for the image picked now; another one picked shows
  // "Loading" until its own arrives.
  const [fetched, setFetched] = useState<{ id: string; url: string | null } | null>(null)
  const src = imageId && fetched?.id === imageId ? fetched.url : null
  const loading = Boolean(imageId) && fetched?.id !== imageId
  useEffect(() => {
    if (!imageId) return
    let cancelled = false
    fetch(`${api}/media/${imageId}?depth=0`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((doc) => {
        if (cancelled) return
        const url = doc?.sizes?.medium?.url || doc?.url || null
        setFetched({ id: imageId, url: doc?.mimeType?.startsWith('image/') ? url : null })
      })
      .catch(() => !cancelled && setFetched({ id: imageId, url: null }))
    return () => {
      cancelled = true
    }
  }, [api, imageId])

  // The picture's own proportions, once it has loaded.
  const [natural, setNatural] = useState<{ src: string; w: number; h: number } | null>(null)
  const [view, setView] = useState<View>('desktop')

  const frames = asFrames(value)
  const spot = frames[view]
  const ratio = ratioOf(view, titles)
  const update = (next: Spot) => setValue({ ...frames, [view]: next })

  const muted = { color: 'var(--theme-elevation-500)', fontSize: 13, margin: 0 }
  const button: React.CSSProperties = {
    cursor: 'pointer',
    fontSize: 13,
    padding: '4px 10px',
    borderRadius: 4,
    border: '1px solid var(--theme-elevation-200)',
    background: 'var(--theme-elevation-50)',
    color: 'var(--theme-text)',
  }

  if (!imageId) return null

  return (
    <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
      <label className="field-label">Position the Cover Image</label>
      <p style={{ ...muted, marginBottom: 10 }}>
        The website crops the picture differently in each place below, and each one is set on its
        own. Pick one, then drag its frame on the picture to choose what shows, and drag a corner to
        zoom in or out. The shaded part is cut off. Clicking the picture on the site still opens it
        whole.
      </p>
      {!src ? (
        <p style={muted}>
          {loading
            ? 'Loading the picture…'
            : 'This file is not a picture, so there is nothing to position.'}
        </p>
      ) : (
        <>
          {/* Loaded hidden first, only to learn the picture's proportions. */}
          {natural?.src !== src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt=""
              style={{ display: 'none' }}
              onLoad={(event) =>
                setNatural({
                  src,
                  w: event.currentTarget.naturalWidth,
                  h: event.currentTarget.naturalHeight,
                })
              }
            />
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {VIEWS.map(({ key, label }) => (
              <Preview
                key={key}
                src={src}
                ratio={ratioOf(key, titles)}
                spot={frames[key]}
                label={label}
                selected={key === view}
                onSelect={() => setView(key)}
              />
            ))}
          </div>
          {natural?.src === src && natural.w > 0 ? (
            <Cropper src={src} natural={natural} ratio={ratio} spot={spot} onChange={update} />
          ) : (
            <p style={muted}>Loading the picture…</p>
          )}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 12,
              marginTop: 12,
            }}
          >
            <label htmlFor={`${path}-zoom`} style={{ fontSize: 13 }}>
              Zoom ({VIEWS.find((v) => v.key === view)?.label})
            </label>
            <input
              id={`${path}-zoom`}
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.05}
              value={spot.zoom}
              onChange={(event) =>
                update({ ...spot, zoom: Math.round(Number(event.target.value) * 100) / 100 })
              }
              style={{ width: 200 }}
            />
            <span style={muted}>{spot.zoom.toFixed(2)}×</span>
            <button type="button" onClick={() => update(CENTRE)} style={button}>
              Reset this one
            </button>
            <button
              type="button"
              onClick={() => setValue({ desktop: spot, phone: spot, page: spot })}
              style={button}
              title="Give the other two the same position and zoom as this one"
            >
              Use for all three
            </button>
          </div>
        </>
      )}
    </div>
  )
}

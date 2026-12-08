'use client'
import { useEffect, useRef, useState } from 'react'
import { useConfig, useField, useFormFields } from '@payloadcms/ui'
import { MAX_HOME_NEWS_HEADLINES } from '../../lib/homepageLimits'

/**
 * Where the cover image sits in the frames the website crops it to: the point
 * to keep in view (x, y as % of the picture) and how far to zoom in. The site
 * draws it with object-position and a scale around that same point -- see
 * coverStyle in the website's src/data/articles.ts -- so these previews show
 * exactly what it shows.
 */
type Frame = { x: number; y: number; zoom: number }

const DEFAULT: Frame = { x: 50, y: 50, zoom: 1 }
const MAX_ZOOM = 3

const idOf = (value: unknown): string | null => {
  if (value && typeof value === 'object' && 'id' in value) return String(value.id)
  return value ? String(value) : null
}

function asFrame(value: unknown): Frame {
  if (!value || typeof value !== 'object') return DEFAULT
  const v = value as Partial<Frame>
  const num = (n: unknown, fallback: number) =>
    typeof n === 'number' && isFinite(n) ? n : fallback
  return { x: num(v.x, 50), y: num(v.y, 50), zoom: num(v.zoom, 1) }
}

/**
 * The shape of the homepage's photo carousel on a computer screen. It shares
 * the row with the list of titles, and takes more of it the fewer titles
 * there are -- the same split as newsColumns in the website's routes/index.tsx
 * -- on a typical 1440 x 900 screen.
 */
function desktopRatio(titles: number): number {
  const height = 669
  const row = 1376 - 48
  if (titles === 0) return 1376 / height
  if (titles >= 4) return row / 2 / height
  if (titles === 3) return (row * 3) / 5 / height
  return (row * 2) / 3 / height
}

const round = (n: number) => Math.round(n * 10) / 10
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

/** One cropped frame, the same as on the site, that can be dragged to move the picture. */
function Preview({
  src,
  ratio,
  width,
  label,
  frame,
  onMove,
}: {
  src: string
  ratio: number
  width: number
  label: string
  frame: Frame
  onMove: (next: Frame) => void
}) {
  const imgRef = useRef<HTMLImageElement>(null)
  const drag = useRef<{ x: number; y: number; frame: Frame } | null>(null)
  const height = Math.round(width / ratio)

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, frame }
  }
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = drag.current
    const img = imgRef.current
    if (!start || !img?.naturalWidth) return
    // The picture as object-fit: cover lays it out, before the zoom.
    const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight)
    const coverW = img.naturalWidth * scale
    const coverH = img.naturalHeight * scale
    // How far the focus point moves for each pixel dragged, so the bit of
    // picture under the pointer stays under it (see the derivation in
    // coverStyle): -drag / (zoom * coverSize - frameSize).
    const spanX = start.frame.zoom * coverW - width
    const spanY = start.frame.zoom * coverH - height
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    onMove({
      zoom: start.frame.zoom,
      x: spanX > 0.5 ? round(clamp(start.frame.x - (dx / spanX) * 100, 0, 100)) : start.frame.x,
      y: spanY > 0.5 ? round(clamp(start.frame.y - (dy / spanY) * 100, 0, 100)) : start.frame.y,
    })
  }
  const onPointerUp = () => {
    drag.current = null
  }

  return (
    <figure style={{ margin: 0 }}>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        title="Drag to move the picture"
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          borderRadius: 4,
          cursor: 'grab',
          touchAction: 'none',
          background: 'var(--theme-elevation-100)',
          outline: '2px solid var(--theme-elevation-200)',
        }}
      >
        <img
          ref={imgRef}
          src={src}
          alt=""
          draggable={false}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: `${frame.x}% ${frame.y}%`,
            transform: `scale(${frame.zoom})`,
            transformOrigin: `${frame.x}% ${frame.y}%`,
            userSelect: 'none',
            pointerEvents: 'none',
          }}
        />
      </div>
      <figcaption style={{ fontSize: 12, color: 'var(--theme-elevation-500)', marginTop: 4 }}>
        {label}
      </figcaption>
    </figure>
  )
}

/**
 * Instagram-style positioning for a news entry's cover image: drag the
 * picture inside the frame to choose which part of it shows, and zoom in if
 * needed. Wide and tall pictures alike are cropped to fill the homepage
 * carousel and the News & Announcements page; this decides the crop.
 */
export default function ImageFramer({ path }: { path: string }) {
  const { value, setValue } = useField<Frame | null>({ path })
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

  const frame = asFrame(value)
  const muted = { color: 'var(--theme-elevation-500)', fontSize: 13, margin: 0 }

  if (!imageId) return null

  return (
    <div className="field-type" style={{ marginBottom: 'var(--base)' }}>
      <label className="field-label">Position the Cover Image</label>
      <p style={{ ...muted, marginBottom: 10 }}>
        Drag the picture inside any frame to choose which part of it shows, and zoom in if you need
        to. The frames are the shapes the website crops it to; clicking the picture on the site
        still opens it whole.
      </p>
      {!src ? (
        <p style={muted}>
          {loading
            ? 'Loading the picture…'
            : 'This file is not a picture, so there is nothing to position.'}
        </p>
      ) : (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 16 }}>
            <Preview
              src={src}
              ratio={desktopRatio(titles)}
              width={titles === 0 ? 520 : 340}
              label="Homepage, computer"
              frame={frame}
              onMove={setValue}
            />
            <Preview
              src={src}
              ratio={343 / 288}
              width={200}
              label="Homepage, phone"
              frame={frame}
              onMove={setValue}
            />
            <Preview
              src={src}
              ratio={21 / 9}
              width={320}
              label="News & Announcements page"
              frame={frame}
              onMove={setValue}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
            <label htmlFor={`${path}-zoom`} style={{ fontSize: 13 }}>
              Zoom
            </label>
            <input
              id={`${path}-zoom`}
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.05}
              value={frame.zoom}
              onChange={(event) =>
                setValue({ ...frame, zoom: Math.round(Number(event.target.value) * 100) / 100 })
              }
              style={{ width: 200 }}
            />
            <span style={muted}>{frame.zoom.toFixed(2)}×</span>
            <button
              type="button"
              onClick={() => setValue(null)}
              disabled={!value}
              style={{
                cursor: value ? 'pointer' : 'default',
                fontSize: 13,
                padding: '4px 10px',
                borderRadius: 4,
                border: '1px solid var(--theme-elevation-200)',
                background: 'var(--theme-elevation-50)',
                color: 'var(--theme-text)',
                opacity: value ? 1 : 0.5,
              }}
            >
              Reset to centre
            </button>
          </div>
        </>
      )}
    </div>
  )
}

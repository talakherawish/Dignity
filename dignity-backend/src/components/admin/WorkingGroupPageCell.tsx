'use client'
import { toast, useConfig } from '@payloadcms/ui'
import type { DefaultCellComponentProps } from 'payload'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

type Choice = 'show' | 'hide'

/**
 * The Working Group Page column on the Working Group list: a switch, clicked
 * in the table, that shows the person on the public Working Group page or
 * hides them from it -- saved straight away, without opening them. It sends
 * the same Shown / Hidden choice as the field on their form (Participants.ts),
 * so they stay published either way.
 */
export default function WorkingGroupPageCell({ cellData, rowData }: DefaultCellComponentProps) {
  const { config } = useConfig()
  const router = useRouter()
  const [value, setValue] = useState<Choice>(cellData === 'hide' ? 'hide' : 'show')
  const [busy, setBusy] = useState(false)

  // A save elsewhere (the bulk buttons, the form) refreshes the list.
  useEffect(() => setValue(cellData === 'hide' ? 'hide' : 'show'), [cellData])

  const shown = value === 'show'

  const toggle = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    const next: Choice = shown ? 'hide' : 'show'
    setValue(next)
    setBusy(true)
    try {
      const res = await fetch(`${config.routes.api}/participants/${rowData.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workingGroupPage: next }),
      })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error(json?.errors?.[0]?.message ?? json?.message ?? `Error ${res.status}`)
      }
      router.refresh()
    } catch (err) {
      setValue(shown ? 'show' : 'hide')
      toast.error(
        `Could not update ${rowData.name ?? 'this person'}: ${(err as Error).message}. Nothing was changed.`,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={shown}
      onClick={toggle}
      disabled={busy}
      title={
        shown
          ? 'Listed on the Working Group page. Click to hide.'
          : 'Not on the Working Group page. Click to show.'
      }
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '3px 10px 3px 4px',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: 999,
        background: shown ? 'var(--theme-success-100)' : 'var(--theme-elevation-50)',
        color: shown ? 'var(--theme-success-800)' : 'var(--theme-elevation-600)',
        font: 'inherit',
        fontSize: 13,
        cursor: busy ? 'wait' : 'pointer',
        opacity: busy ? 0.7 : 1,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        aria-hidden
        style={{
          position: 'relative',
          width: 28,
          height: 16,
          borderRadius: 999,
          background: shown ? 'var(--theme-success-500)' : 'var(--theme-elevation-300)',
          transition: 'background 150ms',
          flexShrink: 0,
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: shown ? 14 : 2,
            width: 12,
            height: 12,
            borderRadius: '50%',
            background: '#fff',
            transition: 'left 150ms',
          }}
        />
      </span>
      {shown ? 'Shown' : 'Hidden'}
    </button>
  )
}

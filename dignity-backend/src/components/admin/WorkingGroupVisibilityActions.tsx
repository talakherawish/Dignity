'use client'
import { Button, toast, useConfig, useRouteCache, useSelection } from '@payloadcms/ui'
import { useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import { mergeListSearchAndWhere } from 'payload/shared'

type Choice = 'show' | 'hide'

/**
 * Above the Working Group list, once one or more people are ticked: show them
 * on the public Working Group page, or hide them from it, all at once. The
 * same Shown / Hidden choice as the Working Group Page field on each person
 * (Participants.ts), so it goes through the same hook and leaves them
 * published either way -- this is not Publish / Unpublish.
 *
 * "Select all" across pages acts on everyone the list is showing, the search
 * box included, as Payload's own bulk buttons do.
 */
export default function WorkingGroupVisibilityActions() {
  const { count, getQueryParams, toggleAll } = useSelection()
  const { config, getEntityConfig } = useConfig()
  const { clearRouteCache } = useRouteCache()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [busy, setBusy] = useState(false)

  if (count === 0) return null

  const apply = async (choice: Choice) => {
    setBusy(true)
    try {
      const collectionConfig = getEntityConfig({ collectionSlug: 'participants' })
      const search = searchParams.get('search')
      const searchWhere =
        search && collectionConfig
          ? mergeListSearchAndWhere({ collectionConfig, search })
          : undefined
      const res = await fetch(`${config.routes.api}/participants${getQueryParams(searchWhere)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workingGroupPage: choice }),
      })
      const json = await res.json().catch(() => ({}))
      const updated: number = json?.docs?.length ?? 0
      const failed: { message?: string }[] = json?.errors ?? []
      if (updated > 0) {
        const people = updated === 1 ? '1 person' : `${updated} people`
        toast.success(
          choice === 'show'
            ? `${people} now shown on the Working Group page.`
            : `${people} now hidden from the Working Group page.`,
        )
      }
      if (failed.length > 0 || !res.ok) {
        toast.error(json?.message ?? 'Some people could not be updated.', {
          description:
            failed
              .map((e) => e.message)
              .filter(Boolean)
              .join('\n') || undefined,
        })
      }
      toggleAll()
      clearRouteCache()
      router.refresh()
    } catch {
      toast.error('Could not reach the server. Nothing was changed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 'calc(var(--base) / 2)',
        marginBottom: 'var(--base)',
      }}
    >
      <span>{count} selected — Working Group page:</span>
      <Button
        buttonStyle="secondary"
        size="small"
        margin={false}
        disabled={busy}
        onClick={() => apply('show')}
      >
        Show on page
      </Button>
      <Button
        buttonStyle="secondary"
        size="small"
        margin={false}
        disabled={busy}
        onClick={() => apply('hide')}
      >
        Hide from page
      </Button>
    </div>
  )
}

'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function AdminActions({ kind, id, suspended, status, active }: { kind: 'user' | 'book' | 'report'; id: string; suspended?: boolean; status?: string; active?: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  async function perform(action: string) {
    if (kind === 'book' && !window.confirm('Remove this book listing from the public library?')) return
    setBusy(true)
    setError('')
    const endpoint = kind === 'user' ? `/api/admin/users/${id}` : kind === 'book' ? `/api/admin/books/${id}` : `/api/admin/reports/${id}`
    try {
      const response = kind === 'book'
        ? await fetch(endpoint, { method: 'DELETE' })
        : await fetch(endpoint, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(kind === 'user' ? { suspended: action === 'suspend' } : { status: action }),
          })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(result.error || 'This moderation action failed.')
        return
      }
      router.refresh()
    } catch {
      setError('Could not reach the moderation service. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
    {kind === 'user' && <button type="button" className="button button-outline button-small" disabled={busy} onClick={() => perform(suspended ? 'restore' : 'suspend')}>{suspended ? 'Restore account' : 'Suspend account'}</button>}
    {kind === 'book' && active && <button type="button" className="button button-outline button-small" disabled={busy} onClick={() => perform('remove')}>Remove listing</button>}
    {kind === 'report' && status === 'open' && <button type="button" className="button button-outline button-small" disabled={busy} onClick={() => perform('reviewing')}>Start review</button>}
    {kind === 'report' && status !== 'resolved' && status !== 'dismissed' && <>
      <button type="button" className="button button-primary button-small" disabled={busy} onClick={() => perform('resolved')}>Resolve</button>
      <button type="button" className="button button-outline button-small" disabled={busy} onClick={() => perform('dismissed')}>Dismiss</button>
    </>}
    {error && <span role="alert" aria-live="polite" style={{ color: '#8b392e' }}>{error}</span>}
  </div>
}

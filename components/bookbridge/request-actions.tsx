'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function RequestActions({
  requestId,
  status,
  role,
}: {
  requestId: string
  status: string
  role: 'owner' | 'borrower'
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const router = useRouter()

  async function transition(action: 'approve' | 'reject' | 'cancel' | 'complete') {
    setBusy(true)
    setMessage('')
    const url =
      action === 'approve'
        ? `/api/requests/${requestId}/approve`
        : action === 'complete'
          ? `/api/requests/${requestId}/complete`
          : `/api/requests/${requestId}/respond`
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      setMessage(result.error || 'The request could not be updated.')
      setBusy(false)
      return
    }
    router.refresh()
    setBusy(false)
  }

  async function contact() {
    setBusy(true)
    setMessage('')
    const response = await fetch(`/api/requests/${requestId}/contact`, { cache: 'no-store' })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      setMessage(result.error || 'Contact details are unavailable.')
      setBusy(false)
      return
    }
    window.location.assign(result.whatsappUrl)
    setBusy(false)
  }

  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
      {status === 'pending' && role === 'owner' && (
        <>
          <button
            type="button"
            className="button button-primary button-small"
            disabled={busy}
            onClick={() => transition('approve')}
          >
            Accept
          </button>
          <button
            type="button"
            className="button button-outline button-small"
            disabled={busy}
            onClick={() => transition('reject')}
          >
            Reject
          </button>
        </>
      )}
      {status === 'pending' && role === 'borrower' && (
        <button
          type="button"
          className="button button-outline button-small"
          disabled={busy}
          onClick={() => transition('cancel')}
        >
          Cancel request
        </button>
      )}
      {status === 'approved' && (
        <>
          <button
            type="button"
            className="button button-primary button-small"
            disabled={busy}
            onClick={contact}
          >
            Contact on WhatsApp
          </button>
          {role === 'owner' && (
            <button
              type="button"
              className="button button-outline button-small"
              disabled={busy}
              onClick={() => transition('complete')}
            >
              Mark completed
            </button>
          )}
        </>
      )}
      {message && (
        <span role="alert" style={{ width: '100%', color: '#8b392e', fontSize: 13 }}>
          {message}
        </span>
      )}
    </div>
  )
}

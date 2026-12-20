'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Notice = {
  id: string
  title: string
  message: string
  is_read: boolean
  related_book_id: string | null
  related_request_id: string | null
  type: string
  created_at?: string
}

export function NotificationList({ items }: { items: Notice[] }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  async function markRead(id?: string) {
    setBusy(true)
    setError('')
    const response = await fetch(id ? `/api/notifications/${id}` : '/api/notifications/read-all', {
      method: id ? 'PATCH' : 'POST',
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(result.error || 'Could not update notifications.')
      setBusy(false)
      return
    }
    router.refresh()
    setBusy(false)
  }

  return (
    <div>
      {items.some((item) => !item.is_read) && (
        <div style={{ marginBottom: 12, textAlign: 'left' }}>
          <button
            type="button"
            className="button button-outline button-small"
            disabled={busy}
            onClick={() => markRead()}
          >
            Mark all as read
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {items.map((item) => (
        <article
          key={item.id}
          style={{
            padding: 14,
            textAlign: 'left',
            borderBottom: '1px solid var(--border)',
            opacity: item.is_read ? 0.72 : 1,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <strong>{item.title}</strong>
            {item.created_at && (
              <small style={{ color: 'var(--muted-foreground)' }}>
                {new Date(item.created_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </small>
            )}
          </div>
          <p style={{ margin: '6px 0 10px' }}>{item.message}</p>
          <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            {item.related_request_id && (
              <Link className="text-link" href={`/dashboard/requests/${item.related_request_id}`}>
                View request details
              </Link>
            )}
            {item.related_book_id && (
              <Link className="text-link" href={`/books/${item.related_book_id}`}>
                View book
              </Link>
            )}
            {item.type === 'request_received' && (
              <Link className="text-link" href="/dashboard/incoming-requests">
                Incoming requests
              </Link>
            )}
            {item.type !== 'request_received' && (
              <Link className="text-link" href="/dashboard/my-requests">
                My book requests
              </Link>
            )}
            {!item.is_read && (
              <button
                type="button"
                className="text-link"
                style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer' }}
                disabled={busy}
                onClick={() => markRead(item.id)}
              >
                Mark as read
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Bell } from 'lucide-react'

type HeaderNotification = {
  id: string
  title: string
  message: string
  type: string
  related_request_id: string | null
  is_read: boolean
  created_at: string
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [items, setItems] = useState<HeaderNotification[]>([])

  async function loadNotifications() {
    try {
      const response = await fetch('/api/notifications', { cache: 'no-store' })
      if (!response.ok) return
      const data = await response.json().catch(() => null)
      if (data) {
        setUnreadCount(data.unreadCount ?? 0)
        setItems(Array.isArray(data.notifications) ? data.notifications : [])
      }
    } catch {
      // Ignore transient polling failures
    }
  }

  useEffect(() => {
    loadNotifications()
  }, [])

  async function markRead(id: string) {
    await fetch(`/api/notifications/${id}`, { method: 'PATCH' }).catch(() => {})
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
    setUnreadCount((prev) => Math.max(0, prev - 1))
  }

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        className="button button-outline button-small"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        onClick={() => {
          const next = !open
          setOpen(next)
          if (next) loadNotifications()
        }}
        style={{ position: 'relative', padding: '0 12px' }}
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span className="notif-badge" aria-hidden="true">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="notif-dropdown" role="region" aria-label="Recent notifications">
          <div className="notif-dropdown-head">
            <strong>Notifications</strong>
            <Link className="text-link" href="/dashboard/notifications" onClick={() => setOpen(false)}>
              View all
            </Link>
          </div>
          {items.length ? (
            <div className="notif-dropdown-list">
              {items.slice(0, 5).map((item) => {
                const targetHref = item.related_request_id
                  ? `/dashboard/requests/${item.related_request_id}`
                  : item.type === 'request_received'
                    ? '/dashboard/incoming-requests'
                    : '/dashboard/my-requests'
                return (
                  <Link
                    key={item.id}
                    href={targetHref}
                    className={`notif-dropdown-item ${item.is_read ? '' : 'notif-dropdown-unread'}`}
                    onClick={() => {
                      if (!item.is_read) markRead(item.id)
                      setOpen(false)
                    }}
                  >
                    <strong>{item.title}</strong>
                    <p>{item.message}</p>
                    <small>
                      {new Date(item.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </small>
                  </Link>
                )
              })}
            </div>
          ) : (
            <p style={{ padding: 14, margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
              No notifications yet.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

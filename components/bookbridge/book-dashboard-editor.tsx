'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Edit3, PlusCircle, X } from 'lucide-react'
import { AddBookForm, type BookDraft } from '@/components/bookbridge/add-book-form'

export function BookDashboardEditor({
  book,
  missingCount,
}: {
  book: BookDraft
  missingCount: number
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [savedBanner, setSavedBanner] = useState(false)

  function handleSaved() {
    setSavedBanner(true)
    setOpen(false)
    router.refresh()
  }

  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          className={open ? 'button button-outline button-small' : 'button button-primary button-small'}
          onClick={() => {
            setSavedBanner(false)
            setOpen((prev) => !prev)
          }}
        >
          {open ? (
            <>
              <X size={15} /> Close editor
            </>
          ) : missingCount > 0 ? (
            <>
              <PlusCircle size={15} /> Add missing details ({missingCount})
            </>
          ) : (
            <>
              <Edit3 size={15} /> Edit book details
            </>
          )}
        </button>
      </div>

      {savedBanner && !open && (
        <div className="form-alert form-alert-success" role="status" style={{ marginTop: 14 }}>
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>Book details updated</strong>
            <p>Your changes have been saved to the database and refreshed below.</p>
          </div>
        </div>
      )}

      {open && (
        <div style={{ marginTop: 18 }}>
          <AddBookForm book={book} onSaved={handleSaved} />
        </div>
      )}
    </div>
  )
}

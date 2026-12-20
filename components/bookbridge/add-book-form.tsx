'use client'

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle2, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import {
  ALLOWED_COVER_MIME_TYPES,
  BOOK_CATEGORIES,
  BOOK_CONDITIONS,
  INITIAL_AVAILABILITY_OPTIONS,
  MAX_COVER_IMAGE_BYTES,
  SHARING_TYPES,
  extractUserCoverPath,
} from '@/lib/books'

export type BookDraft = {
  id: string
  title: string
  author: string
  category: string
  description: string | null
  condition: 'New' | 'Like New' | 'Very Good' | 'Good' | 'Fair' | 'Acceptable'
  sharing_type?: 'Give Away' | 'Borrow' | 'Exchange' | null
  availability_status?: string | null
  additional_notes?: string | null
  language: string | null
  isbn: string | null
  publisher: string | null
  edition: string | null
  publication_year: number | null
  lending_duration_days: number | null
  cover_image_url: string | null
}

export function AddBookForm({
  book,
  onSaved,
}: {
  book?: BookDraft
  onSaved?: (savedId: string) => void
}) {
  const router = useRouter()
  const submittingRef = useRef(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [error, setError] = useState('')
  const [success, setSuccess] = useState<{ id: string; title: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(book?.cover_image_url ?? null)
  const [removeExistingCover, setRemoveExistingCover] = useState(false)

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const conditionOptions = book?.condition && !BOOK_CONDITIONS.includes(book.condition as (typeof BOOK_CONDITIONS)[number])
    ? [...BOOK_CONDITIONS, book.condition]
    : [...BOOK_CONDITIONS]

  const isAvailabilityLocked =
    book?.availability_status === 'lent_out' || book?.availability_status === 'pending_request'

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setError('')
    const file = event.target.files?.[0] ?? null
    if (!file) return

    if (!ALLOWED_COVER_MIME_TYPES.includes(file.type as (typeof ALLOWED_COVER_MIME_TYPES)[number])) {
      setError('Please choose a JPG, PNG, or WebP image for the book cover.')
      event.target.value = ''
      return
    }
    if (file.size > MAX_COVER_IMAGE_BYTES) {
      setError('Cover image must be 5 MB or smaller.')
      event.target.value = ''
      return
    }

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(file)
    setRemoveExistingCover(false)
    setPreviewUrl(URL.createObjectURL(file))
  }

  function handleRemoveCover() {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl)
    }
    setSelectedFile(null)
    setPreviewUrl(null)
    setRemoveExistingCover(true)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || busy) return

    setError('')
    setSuccess(null)

    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') || '').trim()
    const author = String(form.get('author') || '').trim()
    const category = String(form.get('category') || '').trim()
    const condition = String(form.get('condition') || '').trim()
    const sharingType = String(form.get('sharingType') || 'Borrow').trim()
    const availabilityStatus = String(form.get('availabilityStatus') || 'available').trim()
    const description = String(form.get('description') || '').trim()
    const additionalNotes = String(form.get('additionalNotes') || '').trim()
    const isbn = String(form.get('isbn') || '').trim()
    const language = String(form.get('language') || '').trim()
    const publisher = String(form.get('publisher') || '').trim()
    const edition = String(form.get('edition') || '').trim()
    const rawYear = String(form.get('publicationYear') || '').trim()
    const rawDuration = String(form.get('lendingDurationDays') || '').trim()

    if (!title) {
      setError('Book title is required.')
      return
    }
    if (!author) {
      setError('Author name is required.')
      return
    }
    if (!category) {
      setError('Please select a book category.')
      return
    }
    if (isbn && !/^[0-9Xx-\s]{4,24}$/.test(isbn)) {
      setError('Please enter a valid ISBN (letters X, numbers, and hyphens only).')
      return
    }

    const publicationYear = rawYear ? Number(rawYear) : null
    if (publicationYear !== null && (!Number.isInteger(publicationYear) || publicationYear < 1000 || publicationYear > 2100)) {
      setError('Publication year must be between 1000 and 2100.')
      return
    }

    const lendingDurationDays = rawDuration ? Number(rawDuration) : null
    if (lendingDurationDays !== null && (!Number.isInteger(lendingDurationDays) || lendingDurationDays < 1 || lendingDurationDays > 365)) {
      setError('Lending period must be between 1 and 365 days.')
      return
    }

    submittingRef.current = true
    setBusy(true)

    let uploadedStoragePath: string | null = null
    let supabaseClient: ReturnType<typeof createClient> = null
    let currentUserId: string | null = null

    try {
      let coverImageUrl: string | null = removeExistingCover ? null : (book?.cover_image_url ?? null)

      if (selectedFile) {
        supabaseClient = createClient()
        if (!supabaseClient) {
          setError('The library connection is not configured.')
          return
        }
        const {
          data: { user },
        } = await supabaseClient.auth.getUser()
        if (!user) {
          setError('Please sign in before listing a book.')
          return
        }
        currentUserId = user.id

        const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100) || 'cover.jpg'
        const path = `${user.id}/${crypto.randomUUID()}-${safeName}`
        const upload = await supabaseClient.storage
          .from('book-covers')
          .upload(path, selectedFile, { contentType: selectedFile.type, upsert: false })

        if (upload.error) {
          console.error('[AddBookForm] Storage upload failed:', upload.error)
          const msg = upload.error.message || ''
          if (/bucket not found/i.test(msg)) {
            setError('Cover storage bucket "book-covers" was not found. Ensure the Supabase storage bucket and policies are configured.')
          } else if (/row-level security|unauthorized|permission/i.test(msg)) {
            setError('Cover upload was rejected by storage permissions. Please sign in again and ensure storage RLS policies are applied.')
          } else {
            setError(`Cover image upload failed: ${msg || 'Please try again.'}`)
          }
          return
        }

        uploadedStoragePath = upload.data.path
        const publicUrl = supabaseClient.storage.from('book-covers').getPublicUrl(upload.data.path).data.publicUrl
        if (!publicUrl || !/^https?:\/\//i.test(publicUrl)) {
          await supabaseClient.storage.from('book-covers').remove([uploadedStoragePath]).catch(() => {})
          setError('Could not generate a valid cover image URL. Please try again.')
          return
        }
        coverImageUrl = publicUrl
      }

      const body = {
        title,
        author,
        category,
        condition,
        sharingType,
        availabilityStatus: isAvailabilityLocked ? undefined : availabilityStatus,
        description,
        additionalNotes,
        isbn,
        language,
        publisher,
        edition,
        publicationYear,
        lendingDurationDays,
        coverImageUrl,
      }

      const response = await fetch(book ? `/api/books/${book.id}` : '/api/books', {
        method: book ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })

      const rawText = await response.text()
      let result: {
        id?: unknown
        book?: { id?: unknown }
        error?: string
        code?: string
        details?: Array<{ message?: string }>
      } = {}
      try {
        result = rawText ? JSON.parse(rawText) : {}
      } catch {
        result = {}
      }

      const rawId = result.id ?? result.book?.id
      const savedId = rawId !== undefined && rawId !== null ? String(rawId).trim() : ''
      if (!response.ok || !savedId) {
        console.error('[AddBookForm] Save failed:', {
          status: response.status,
          code: result.code,
          error: result.error,
          bodyPreview: rawText.slice(0, 300),
        })
        if (uploadedStoragePath && supabaseClient) {
          await supabaseClient.storage.from('book-covers').remove([uploadedStoragePath]).catch(() => {})
        }
        const detailText = Array.isArray(result.details) && result.details.length
          ? result.details.map((d) => d.message).filter(Boolean).join(' ')
          : ''
        setError(
          detailText ||
            result.error ||
            `The book could not be saved (HTTP ${response.status}). Please try again.`,
        )
        return
      }

      // Best-effort cleanup of replaced or removed previous cover image
      if (book?.cover_image_url && (uploadedStoragePath || removeExistingCover)) {
        const client = supabaseClient ?? createClient()
        if (client) {
          const uid = currentUserId ?? (await client.auth.getUser()).data.user?.id ?? null
          if (uid) {
            const oldPath = extractUserCoverPath(book.cover_image_url, uid)
            if (oldPath && oldPath !== uploadedStoragePath) {
              await client.storage.from('book-covers').remove([oldPath]).catch(() => {})
            }
          }
        }
      }

      setSuccess({ id: savedId, title })
      router.refresh()

      if (onSaved) {
        onSaved(savedId)
      } else {
        setTimeout(() => {
          router.push(`/dashboard/books/${savedId}`)
        }, 700)
      }
    } catch {
      if (uploadedStoragePath && supabaseClient) {
        await supabaseClient.storage.from('book-covers').remove([uploadedStoragePath]).catch(() => {})
      }
      setError('A network error occurred while saving the book. Please try again.')
    } finally {
      setBusy(false)
      submittingRef.current = false
    }
  }

  return (
    <form className="auth-card book-form-card" onSubmit={submit} noValidate>
      {error && (
        <div className="form-alert form-alert-error" role="alert">
          <strong>Could not save book</strong>
          <p>{error}</p>
        </div>
      )}

      {success && (
        <div className="form-alert form-alert-success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div>
            <strong>{book ? 'Book updated!' : 'Book added to BookBridge!'}</strong>
            <p>
              &ldquo;{success.title}&rdquo; has been saved to the database.{' '}
              <Link className="text-link" href={`/dashboard/books/${success.id}`}>
                Open book dashboard
              </Link>
            </p>
          </div>
        </div>
      )}

      <div className="book-form-grid">
        <div className="book-form-field book-form-field-full">
          <label htmlFor="title">Book title *</label>
          <input
            id="title"
            name="title"
            required
            maxLength={180}
            placeholder="e.g., Clean Code"
            defaultValue={book?.title ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field">
          <label htmlFor="author">Author name *</label>
          <input
            id="author"
            name="author"
            required
            maxLength={160}
            placeholder="e.g., Robert C. Martin"
            defaultValue={book?.author ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field">
          <label htmlFor="isbn">ISBN (optional)</label>
          <input
            id="isbn"
            name="isbn"
            maxLength={24}
            placeholder="e.g., 978-0132350884"
            defaultValue={book?.isbn ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field">
          <label htmlFor="category">Category / Subject *</label>
          <select id="category" name="category" required defaultValue={book?.category ?? ''} disabled={busy}>
            <option value="" disabled>
              Choose a category
            </option>
            {BOOK_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <div className="book-form-field">
          <label htmlFor="condition">Book condition *</label>
          <select id="condition" name="condition" required defaultValue={book?.condition ?? 'Good'} disabled={busy}>
            {conditionOptions.map((condition) => (
              <option key={condition} value={condition}>
                {condition}
              </option>
            ))}
          </select>
        </div>

        <div className="book-form-field">
          <label htmlFor="sharingType">Sharing type *</label>
          <select
            id="sharingType"
            name="sharingType"
            required
            defaultValue={book?.sharing_type ?? 'Borrow'}
            disabled={busy}
          >
            {SHARING_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>

        <div className="book-form-field">
          <label htmlFor="availabilityStatus">Availability status *</label>
          <select
            id="availabilityStatus"
            name="availabilityStatus"
            required
            defaultValue={
              book?.availability_status === 'unavailable' ? 'unavailable' : 'available'
            }
            disabled={busy || isAvailabilityLocked}
          >
            {INITIAL_AVAILABILITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {isAvailabilityLocked && (
            <small className="field-hint">
              Status is currently &ldquo;{book?.availability_status?.replaceAll('_', ' ')}&rdquo; due to an active request or loan.
            </small>
          )}
        </div>

        <div className="book-form-field book-form-field-full">
          <label htmlFor="description">Book description</label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={4000}
            placeholder="Share a brief overview of what the book covers or why you recommend it."
            defaultValue={book?.description ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field book-form-field-full">
          <label htmlFor="additionalNotes">Additional notes</label>
          <textarea
            id="additionalNotes"
            name="additionalNotes"
            rows={2}
            maxLength={1000}
            placeholder="Optional notes on pickup location, preferred return timing, or book wear."
            defaultValue={book?.additional_notes ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field book-form-field-full">
          <label htmlFor="cover">Book cover image (JPG, PNG, WebP; up to 5 MB)</label>
          <div className="cover-upload-box">
            {previewUrl ? (
              <div className="cover-preview-wrap">
                <img src={previewUrl} alt="Selected book cover preview" className="cover-preview-img" />
                <div className="cover-preview-actions">
                  <span>{selectedFile ? selectedFile.name : 'Current cover image'}</span>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    onClick={handleRemoveCover}
                    disabled={busy}
                  >
                    <Trash2 size={14} /> Remove image
                  </button>
                </div>
              </div>
            ) : (
              <div className="cover-upload-placeholder">
                <ImagePlus size={24} aria-hidden="true" />
                <span>Choose a cover photo to preview before uploading</span>
              </div>
            )}
            <input
              ref={fileInputRef}
              id="cover"
              name="cover"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              disabled={busy}
            />
          </div>
        </div>

        <div className="book-form-field">
          <label htmlFor="language">Language</label>
          <input
            id="language"
            name="language"
            maxLength={80}
            placeholder="e.g., English"
            defaultValue={book?.language ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field">
          <label htmlFor="lendingDurationDays">Usual lending period (days)</label>
          <input
            id="lendingDurationDays"
            name="lendingDurationDays"
            type="number"
            min="1"
            max="365"
            placeholder="e.g., 14"
            defaultValue={book?.lending_duration_days ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field">
          <label htmlFor="publisher">Publisher</label>
          <input
            id="publisher"
            name="publisher"
            maxLength={160}
            defaultValue={book?.publisher ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field">
          <label htmlFor="edition">Edition</label>
          <input
            id="edition"
            name="edition"
            maxLength={100}
            defaultValue={book?.edition ?? ''}
            disabled={busy}
          />
        </div>

        <div className="book-form-field">
          <label htmlFor="publicationYear">Publication year</label>
          <input
            id="publicationYear"
            name="publicationYear"
            type="number"
            min="1000"
            max="2100"
            defaultValue={book?.publication_year ?? ''}
            disabled={busy}
          />
        </div>
      </div>

      <button className="button button-primary" type="submit" disabled={busy}>
        {busy ? (
          <>
            <Loader2 size={16} className="spin" aria-hidden="true" />
            {book ? 'Saving changes…' : 'Adding book…'}
          </>
        ) : book ? (
          'Save changes'
        ) : (
          'List this book'
        )}
      </button>
    </form>
  )
}

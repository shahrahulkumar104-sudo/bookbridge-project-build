'use client'

import { FormEvent, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BookOpen, CheckCircle2, Loader2, Search, Send } from 'lucide-react'
import { BOOK_CATEGORIES } from '@/lib/books'

type SearchBook = {
  id: string
  owner_id: string
  title: string
  author: string
  category: string
  condition: string
  sharing_type: string | null
  availability_status: string
  cover_image_url: string | null
  owner: { id: string; full_name: string; city: string | null } | null
}

type UserPrefill = {
  signedIn: boolean
  profileComplete: boolean
  userId: string | null
  fullName: string
  contact: string
}

const FORMATS = ['Any', 'Paperback', 'Hardcover', 'E-book / PDF'] as const

export function RequestABookClient({ user }: { user: UserPrefill }) {
  const router = useRouter()
  const submittingRef = useRef(false)

  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [matches, setMatches] = useState<SearchBook[]>([])

  const [selectedBook, setSelectedBook] = useState<SearchBook | null>(null)
  const [showGeneralForm, setShowGeneralForm] = useState(false)

  const [bookTitle, setBookTitle] = useState('')
  const [author, setAuthor] = useState('')
  const [isbn, setIsbn] = useState('')
  const [category, setCategory] = useState('')
  const [preferredFormat, setPreferredFormat] = useState('Any')
  const [message, setMessage] = useState('')
  const [requesterName, setRequesterName] = useState(user.fullName)
  const [requesterContact, setRequesterContact] = useState(user.contact)
  const [durationDays, setDurationDays] = useState(14)
  const [expectedReturnDate, setExpectedReturnDate] = useState(
    () => new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  )
  const [agreement, setAgreement] = useState(true)

  const [busy, setBusy] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [createdRequestId, setCreatedRequestId] = useState<string | null>(null)

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = query.trim()
    if (!trimmed) return

    setSearching(true)
    setSearchError('')
    setHasSearched(true)
    setSelectedBook(null)
    setCreatedRequestId(null)

    try {
      const response = await fetch(
        `/api/books?q=${encodeURIComponent(trimmed)}&availability=all&pageSize=8`,
      )
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setSearchError(data.error || 'Could not search books right now.')
        setMatches([])
        return
      }
      const list = Array.isArray(data.books) ? (data.books as SearchBook[]) : []
      setMatches(list)
      if (list.length === 0) {
        setBookTitle(trimmed)
        setShowGeneralForm(true)
      }
    } catch {
      setSearchError('Network error while searching books.')
      setMatches([])
    } finally {
      setSearching(false)
    }
  }

  function startBookRequest(book: SearchBook) {
    setSelectedBook(book)
    setShowGeneralForm(false)
    setBookTitle(book.title)
    setAuthor(book.author)
    setCategory(book.category)
    setSubmitError('')
    setCreatedRequestId(null)
  }

  function startGeneralRequest() {
    setSelectedBook(null)
    setShowGeneralForm(true)
    if (query.trim() && !bookTitle) setBookTitle(query.trim())
    setSubmitError('')
    setCreatedRequestId(null)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submittingRef.current || busy) return

    setSubmitError('')
    setCreatedRequestId(null)

    if (!user.signedIn) {
      setSubmitError('Please sign in to submit a book request.')
      return
    }
    if (!user.profileComplete) {
      setSubmitError('Please complete your profile before submitting a request.')
      return
    }

    const titleToSend = selectedBook ? selectedBook.title : bookTitle.trim()
    if (!titleToSend) {
      setSubmitError('Book title is required.')
      return
    }

    submittingRef.current = true
    setBusy(true)

    try {
      const response = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookId: selectedBook?.id ?? null,
          bookTitle: titleToSend,
          author: author.trim(),
          isbn: isbn.trim(),
          category: category.trim(),
          preferredFormat,
          requesterName: requesterName.trim(),
          requesterContact: requesterContact.trim(),
          message: message.trim(),
          durationDays,
          expectedReturnDate,
          agreement,
        }),
      })

      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.requestId) {
        setSubmitError(result.error || 'Could not submit your book request. Please try again.')
        return
      }

      setCreatedRequestId(result.requestId)
      setMessage('')
      router.refresh()
    } catch {
      setSubmitError('A network error occurred while submitting your request.')
    } finally {
      setBusy(false)
      submittingRef.current = false
    }
  }

  return (
    <div style={{ display: 'grid', gap: 28 }}>
      <section className="book-dash-panel">
        <span className="section-kicker">Step 1 · Search existing collection</span>
        <h2 style={{ margin: '6px 0 8px', fontFamily: 'Georgia, serif', fontWeight: 500 }}>
          Check if the book is already on BookBridge
        </h2>
        <p style={{ margin: '0 0 16px', color: 'var(--muted-foreground)', fontSize: 14 }}>
          Search by title, author, or ISBN. If a reader already owns it, you can request it directly from them; otherwise, submit a general book request.
        </p>

        <form className="search-panel" style={{ margin: 0, maxWidth: '100%' }} onSubmit={handleSearch}>
          <Search size={19} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search book title, author, or ISBN..."
            aria-label="Search existing books"
          />
          <button className="button button-primary" type="submit" disabled={searching}>
            {searching ? 'Searching…' : 'Search books'}
          </button>
        </form>

        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
            Can&apos;t find what you need?
          </span>
          <button
            type="button"
            className="button button-outline button-small"
            onClick={startGeneralRequest}
          >
            Request a book not in the collection
          </button>
        </div>

        {searchError && (
          <div className="form-alert form-alert-error" role="alert" style={{ marginTop: 16 }}>
            <p>{searchError}</p>
          </div>
        )}

        {hasSearched && !searching && !searchError && (
          <div style={{ marginTop: 20 }}>
            {matches.length > 0 ? (
              <div className="book-grid">
                {matches.map((book) => {
                  const isOwn = user.userId === book.owner_id
                  const isAvailable = book.availability_status === 'available'
                  return (
                    <article className="book-card" key={book.id}>
                      <div className="book-cover">
                        {book.cover_image_url ? (
                          <img
                            src={book.cover_image_url}
                            alt={`Cover of ${book.title}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <BookOpen size={34} />
                        )}
                      </div>
                      <div className="book-info">
                        <div className="book-card-badges">
                          <span className="book-sharing-badge">{book.sharing_type || 'Borrow'}</span>
                          <span className="availability-label">
                            {book.availability_status.replaceAll('_', ' ')}
                          </span>
                        </div>
                        <h3>
                          <Link href={`/books/${book.id}`}>{book.title}</Link>
                        </h3>
                        <p>by {book.author}</p>
                        <p className="book-owner-line">
                          Owner: {book.owner?.full_name || 'Community member'}
                        </p>
                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                          {isOwn ? (
                            <Link className="text-link" href={`/dashboard/books/${book.id}`}>
                              Manage your book
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="button button-primary button-small"
                              onClick={() => startBookRequest(book)}
                            >
                              {isAvailable ? 'Request from owner' : 'Express interest'}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
              <div className="empty-card">
                <div className="empty-icon">
                  <BookOpen size={21} />
                </div>
                <h3>No matching books found</h3>
                <p>
                  &ldquo;{query}&rdquo; is not currently listed. Use the request form below to submit a general book request.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {(selectedBook || showGeneralForm) && (
        <section className="book-dash-panel">
          <span className="section-kicker">
            {selectedBook ? 'Step 2 · Request from book owner' : 'Step 2 · General book request'}
          </span>
          <h2 style={{ margin: '6px 0 8px', fontFamily: 'Georgia, serif', fontWeight: 500 }}>
            {selectedBook ? `Request “${selectedBook.title}”` : 'Submit a book request'}
          </h2>
          {selectedBook && (
            <p style={{ margin: '0 0 14px', color: 'var(--muted-foreground)', fontSize: 13 }}>
              Owned by {selectedBook.owner?.full_name || 'Community member'} · Status:{' '}
              {selectedBook.availability_status.replaceAll('_', ' ')}. The owner will be notified immediately.
            </p>
          )}

          {!user.signedIn ? (
            <div className="config-callout">
              <div>
                <strong>Sign in required to submit a request</strong>
                <p>Sign in with your BookBridge account so the owner can respond and your request appears in My Book Requests.</p>
                <Link
                  className="button button-primary button-small"
                  style={{ marginTop: 10 }}
                  href="/login?next=%2Frequest-book"
                >
                  Sign in to continue
                </Link>
              </div>
            </div>
          ) : !user.profileComplete ? (
            <div className="config-callout">
              <div>
                <strong>Complete your profile to submit requests</strong>
                <p>A complete profile with contact details is required before sending requests.</p>
                <Link
                  className="button button-primary button-small"
                  style={{ marginTop: 10 }}
                  href="/complete-profile?next=%2Frequest-book"
                >
                  Complete profile
                </Link>
              </div>
            </div>
          ) : (
            <form className="auth-card book-form-card" style={{ boxShadow: 'none', padding: 0, border: 0 }} onSubmit={handleSubmit}>
              {submitError && (
                <div className="form-alert form-alert-error" role="alert">
                  <strong>Could not submit request</strong>
                  <p>{submitError}</p>
                </div>
              )}

              {createdRequestId && (
                <div className="form-alert form-alert-success" role="status">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <div>
                    <strong>Book request submitted!</strong>
                    <p>
                      {selectedBook
                        ? 'The book owner has been notified and can accept or respond to your request.'
                        : 'Your request has been saved for review.'}{' '}
                      <Link className="text-link" href={`/dashboard/requests/${createdRequestId}`}>
                        View request details
                      </Link>{' '}
                      ·{' '}
                      <Link className="text-link" href="/dashboard/my-requests">
                        My Book Requests
                      </Link>
                    </p>
                  </div>
                </div>
              )}

              <div className="book-form-grid">
                <div className="book-form-field book-form-field-full">
                  <label htmlFor="req-title">Book title *</label>
                  <input
                    id="req-title"
                    required
                    maxLength={180}
                    value={bookTitle}
                    onChange={(e) => setBookTitle(e.target.value)}
                    readOnly={Boolean(selectedBook)}
                    disabled={busy}
                  />
                </div>

                <div className="book-form-field">
                  <label htmlFor="req-author">Author name (optional)</label>
                  <input
                    id="req-author"
                    maxLength={160}
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    readOnly={Boolean(selectedBook)}
                    disabled={busy}
                  />
                </div>

                <div className="book-form-field">
                  <label htmlFor="req-isbn">ISBN (optional)</label>
                  <input
                    id="req-isbn"
                    maxLength={24}
                    value={isbn}
                    onChange={(e) => setIsbn(e.target.value)}
                    disabled={busy}
                  />
                </div>

                <div className="book-form-field">
                  <label htmlFor="req-category">Category / Genre</label>
                  <select
                    id="req-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    disabled={busy || Boolean(selectedBook)}
                  >
                    <option value="">Any category</option>
                    {BOOK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="book-form-field">
                  <label htmlFor="req-format">Preferred format</label>
                  <select
                    id="req-format"
                    value={preferredFormat}
                    onChange={(e) => setPreferredFormat(e.target.value)}
                    disabled={busy}
                  >
                    {FORMATS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="book-form-field">
                  <label htmlFor="req-name">Your name *</label>
                  <input
                    id="req-name"
                    required
                    maxLength={120}
                    value={requesterName}
                    onChange={(e) => setRequesterName(e.target.value)}
                    disabled={busy}
                  />
                </div>

                <div className="book-form-field">
                  <label htmlFor="req-contact">Your contact info</label>
                  <input
                    id="req-contact"
                    maxLength={160}
                    placeholder="WhatsApp or email"
                    value={requesterContact}
                    onChange={(e) => setRequesterContact(e.target.value)}
                    disabled={busy}
                  />
                </div>

                {selectedBook && (
                  <>
                    <div className="book-form-field">
                      <label htmlFor="req-days">Borrowing period (days)</label>
                      <input
                        id="req-days"
                        type="number"
                        min={1}
                        max={365}
                        value={durationDays}
                        onChange={(e) => setDurationDays(Number(e.target.value) || 14)}
                        disabled={busy}
                      />
                    </div>
                    <div className="book-form-field">
                      <label htmlFor="req-return">Expected return date</label>
                      <input
                        id="req-return"
                        type="date"
                        min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                        value={expectedReturnDate}
                        onChange={(e) => setExpectedReturnDate(e.target.value)}
                        disabled={busy}
                      />
                    </div>
                  </>
                )}

                <div className="book-form-field book-form-field-full">
                  <label htmlFor="req-message">Message explaining why you need this book</label>
                  <textarea
                    id="req-message"
                    rows={3}
                    maxLength={1200}
                    placeholder="Share why you're looking for this book or how long you'd like to use it."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    disabled={busy}
                  />
                </div>

                {selectedBook && (
                  <div className="book-form-field book-form-field-full">
                    <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 500 }}>
                      <input
                        type="checkbox"
                        checked={agreement}
                        onChange={(e) => setAgreement(e.target.checked)}
                        style={{ width: 16, minHeight: 16 }}
                        required
                      />
                      I agree to care for the book and return it on time.
                    </label>
                  </div>
                )}
              </div>

              <button className="button button-primary" type="submit" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" /> Submitting request…
                  </>
                ) : (
                  <>
                    <Send size={16} aria-hidden="true" /> Submit Book Request
                  </>
                )}
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Inbox,
  MapPin,
  Plus,
  Tag,
} from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { BookAvailability } from '@/components/bookbridge/book-availability'
import { BookDashboardEditor } from '@/components/bookbridge/book-dashboard-editor'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Book dashboard' }

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const STATUS_DESCRIPTIONS: Record<string, string> = {
  available: 'Visible in Explore and ready for community requests.',
  pending_request: 'A reader has requested this book. Review incoming requests in your dashboard.',
  lent_out: 'Currently lent out to a borrower.',
  unavailable: 'Temporarily hidden from new borrow requests.',
  removed: 'Removed from public listings.',
}

export default async function BookSpecificDashboardPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  if (!UUID_REGEX.test(id)) notFound()

  if (!hasSupabaseConfig()) {
    return (
      <main className="page-content" style={{ paddingTop: 44 }}>
        <Link className="text-link" href="/dashboard/books">
          <ArrowLeft size={15} /> Back to My Books
        </Link>
        <h1 style={{ marginTop: 16 }}>Book dashboard</h1>
        <ConfigNotice />
      </main>
    )
  }

  const supabase = await createClient()
  if (!supabase) redirect(`/login?next=${encodeURIComponent(`/dashboard/books/${id}`)}`)

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/dashboard/books/${id}`)}`)

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_profile_complete')
    .eq('id', user.id)
    .maybeSingle()

  if (!profile?.is_profile_complete) {
    redirect(`/complete-profile?next=${encodeURIComponent(`/dashboard/books/${id}`)}`)
  }

  const { data: book, error } = await supabase
    .from('books')
    .select(
      'id,owner_id,title,author,description,isbn,category,publisher,edition,publication_year,language,condition,sharing_type,additional_notes,cover_image_url,availability_status,lending_duration_days,city,state,country,is_active,created_at,updated_at',
    )
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle()

  if (error) {
    console.error('[BookSpecificDashboardPage] Failed to load book:', {
      id,
      code: error.code,
      message: error.message,
      details: error.details,
    })
    return (
      <main className="page-content" style={{ paddingTop: 44 }}>
        <Link className="text-link" href="/dashboard/books">
          <ArrowLeft size={15} /> Back to My Books
        </Link>
        <div className="config-callout" role="alert" style={{ marginTop: 20 }}>
          <div>
            <strong>Could not load this book dashboard</strong>
            <p>There was a database error while retrieving your book. Please try refreshing the page.</p>
          </div>
        </div>
      </main>
    )
  }

  if (!book) notFound()

  const [{ count: pendingRequestsCount }, { data: recentRequests }] = await Promise.all([
    supabase
      .from('borrow_requests')
      .select('id', { count: 'exact', head: true })
      .eq('book_id', book.id)
      .eq('owner_id', user.id)
      .eq('status', 'pending'),
    supabase
      .from('borrow_requests')
      .select('id,status,requested_duration_days,expected_return_date,created_at')
      .eq('book_id', book.id)
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(3),
  ])

  const missingFields: string[] = []
  if (!book.cover_image_url) missingFields.push('Cover image')
  if (!book.description) missingFields.push('Description')
  if (!book.isbn) missingFields.push('ISBN')
  if (!book.language) missingFields.push('Language')
  if (!book.publisher) missingFields.push('Publisher')
  if (!book.edition) missingFields.push('Edition')
  if (!book.publication_year) missingFields.push('Publication year')
  if (!book.lending_duration_days) missingFields.push('Lending period')
  if (!book.additional_notes) missingFields.push('Additional notes')

  const addedDate = new Date(book.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const updatedDate = new Date(book.updated_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  const locationText = [book.city, book.state, book.country].filter(Boolean).join(', ')
  const statusLabel = String(book.availability_status).replaceAll('_', ' ')

  return (
    <main className="page-content" style={{ paddingTop: 40 }}>
      <div className="book-dash-topbar">
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <Link className="button button-outline button-small" href="/explore">
            <ArrowLeft size={15} /> Back to Books
          </Link>
          <Link className="text-link" href="/dashboard/books">
            My Books
          </Link>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link className="button button-primary button-small" href="/dashboard/books/add">
            <Plus size={15} /> Add Another Book
          </Link>
          {book.is_active && book.availability_status !== 'removed' && (
            <Link className="button button-outline button-small" href={`/books/${book.id}`}>
              View public listing <ArrowUpRight size={14} />
            </Link>
          )}
        </div>
      </div>

      <section className="book-dash-header">
        <span className="eyebrow">
          <span className="eyebrow-dot" />
          Book dashboard
        </span>
        <h1>{book.title}</h1>
        <p className="detail-author">by {book.author}</p>
      </section>

      {missingFields.length > 0 && (
        <div className="config-callout" style={{ maxWidth: '100%', marginTop: 0, marginBottom: 24 }}>
          <div>
            <strong>Some details are not provided yet</strong>
            <p>
              Missing optional information: {missingFields.join(', ')}. Use &ldquo;Add missing details&rdquo; below to
              complete this listing.
            </p>
          </div>
        </div>
      )}

      <div className="book-dash-grid">
        <aside className="book-dash-sidebar">
          <div className="book-cover book-detail-cover">
            {book.cover_image_url ? (
              <img
                src={book.cover_image_url}
                alt={`Cover of ${book.title}`}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <div style={{ textAlign: 'center', padding: 20 }}>
                <BookOpen size={46} aria-hidden="true" />
                <p style={{ marginTop: 10, fontSize: 12 }}>Cover image not provided yet.</p>
              </div>
            )}
          </div>

          <div className="book-dash-panel" style={{ marginTop: 18 }}>
            <span className="section-kicker">Status &amp; Availability</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <span className={`availability-label demo-status-${book.availability_status}`}>{statusLabel}</span>
              <span className="book-sharing-badge">{book.sharing_type || 'Borrow'}</span>
            </div>
            <p style={{ marginTop: 10, fontSize: 13, color: 'var(--muted-foreground)' }}>
              {STATUS_DESCRIPTIONS[book.availability_status] || 'Current listing status.'}
            </p>
            <BookAvailability bookId={book.id} status={book.availability_status} />
          </div>
        </aside>

        <section className="book-dash-main">
          <div className="book-dash-panel">
            <span className="section-kicker">Book Information</span>
            <h2 style={{ margin: '6px 0 14px', fontFamily: 'Georgia, serif', fontWeight: 500 }}>
              Saved details
            </h2>

            <div className="book-dash-section">
              <h3>Description</h3>
              <p className={book.description ? '' : 'book-dash-missing'}>
                {book.description || 'Information not provided yet.'}
              </p>
            </div>

            <div className="book-dash-section">
              <h3>Additional notes</h3>
              <p className={book.additional_notes ? '' : 'book-dash-missing'}>
                {book.additional_notes || 'Information not provided yet.'}
              </p>
            </div>

            <dl className="book-dash-facts">
              <div>
                <dt>Category</dt>
                <dd>{book.category}</dd>
              </div>
              <div>
                <dt>Condition</dt>
                <dd>{book.condition}</dd>
              </div>
              <div>
                <dt>Sharing type</dt>
                <dd>{book.sharing_type || 'Borrow'}</dd>
              </div>
              <div>
                <dt>Availability</dt>
                <dd style={{ textTransform: 'capitalize' }}>{statusLabel}</dd>
              </div>
              <div>
                <dt>ISBN</dt>
                <dd className={book.isbn ? '' : 'book-dash-missing'}>
                  {book.isbn || 'Information not provided yet.'}
                </dd>
              </div>
              <div>
                <dt>Language</dt>
                <dd className={book.language ? '' : 'book-dash-missing'}>
                  {book.language || 'Information not provided yet.'}
                </dd>
              </div>
              <div>
                <dt>Publisher</dt>
                <dd className={book.publisher ? '' : 'book-dash-missing'}>
                  {book.publisher || 'Information not provided yet.'}
                </dd>
              </div>
              <div>
                <dt>Edition</dt>
                <dd className={book.edition ? '' : 'book-dash-missing'}>
                  {book.edition || 'Information not provided yet.'}
                </dd>
              </div>
              <div>
                <dt>Publication year</dt>
                <dd className={book.publication_year ? '' : 'book-dash-missing'}>
                  {book.publication_year ?? 'Information not provided yet.'}
                </dd>
              </div>
              <div>
                <dt>Usual lending period</dt>
                <dd className={book.lending_duration_days ? '' : 'book-dash-missing'}>
                  {book.lending_duration_days
                    ? `${book.lending_duration_days} days`
                    : 'Information not provided yet.'}
                </dd>
              </div>
              <div>
                <dt>
                  <MapPin size={12} style={{ verticalAlign: 'middle' }} /> Location
                </dt>
                <dd className={locationText ? '' : 'book-dash-missing'}>
                  {locationText || 'Information not provided yet.'}
                </dd>
              </div>
              <div>
                <dt>
                  <Calendar size={12} style={{ verticalAlign: 'middle' }} /> Date added
                </dt>
                <dd>{addedDate}</dd>
              </div>
              <div>
                <dt>
                  <Tag size={12} style={{ verticalAlign: 'middle' }} /> Last updated
                </dt>
                <dd>{updatedDate}</dd>
              </div>
            </dl>

            <BookDashboardEditor
              book={{
                id: book.id,
                title: book.title,
                author: book.author,
                category: book.category,
                description: book.description,
                condition: book.condition,
                sharing_type: book.sharing_type,
                availability_status: book.availability_status,
                additional_notes: book.additional_notes,
                language: book.language,
                isbn: book.isbn,
                publisher: book.publisher,
                edition: book.edition,
                publication_year: book.publication_year,
                lending_duration_days: book.lending_duration_days,
                cover_image_url: book.cover_image_url,
              }}
              missingCount={missingFields.length}
            />
          </div>

          <div className="book-dash-panel" style={{ marginTop: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <div>
                <span className="section-kicker">Activity</span>
                <h2 style={{ margin: '4px 0 0', fontFamily: 'Georgia, serif', fontWeight: 500 }}>
                  Borrow requests ({pendingRequestsCount ?? 0} pending)
                </h2>
              </div>
              <Link className="text-link" href="/dashboard/incoming-requests">
                Manage requests <ArrowUpRight size={14} />
              </Link>
            </div>
            {recentRequests?.length ? (
              <div style={{ marginTop: 12 }}>
                {recentRequests.map((req) => (
                  <div
                    key={req.id}
                    style={{
                      padding: '10px 0',
                      borderTop: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      fontSize: 13,
                    }}
                  >
                    <span>
                      <Inbox size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      {req.requested_duration_days} days · Return by {req.expected_return_date}
                    </span>
                    <span className="availability-label">{req.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
                <CheckCircle2 size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                No borrow requests for this book yet.
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

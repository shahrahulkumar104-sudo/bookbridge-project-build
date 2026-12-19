import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, MapPin, Plus, Search } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import {
  ALL_BOOK_CONDITIONS,
  BOOK_AVAILABILITY_STATUSES,
  BOOK_CATEGORIES,
  SHARING_TYPES,
  cleanSearchTerm,
} from '@/lib/books'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Explore books',
  description: 'Browse real books shared by readers in your community on BookBridge.',
}

type SearchParams = Promise<{
  q?: string
  category?: string
  condition?: string
  sharingType?: string
  language?: string
  city?: string
  availability?: string
  sort?: string
  page?: string
}>

type ListedBook = {
  id: string
  title: string
  author: string
  category: string
  condition: string
  sharing_type: string | null
  city: string | null
  state: string | null
  country: string | null
  cover_image_url: string | null
  availability_status: string
  owner_id: string
}

export default async function ExplorePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const configured = hasSupabaseConfig()
  const pageNumber = Math.max(1, Math.min(100, Number.parseInt(params.page || '1', 10) || 1))
  const safeTerm = params.q ? cleanSearchTerm(params.q) : ''

  let books: ListedBook[] = []
  let owners = new Map<string, { full_name: string; city: string | null; country: string | null }>()
  let error = false
  let count = 0
  let isSignedIn = false

  if (configured) {
    const supabase = await createClient()
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      isSignedIn = Boolean(user)

      let query = supabase
        .from('books')
        .select(
          'id,title,author,category,condition,sharing_type,city,state,country,cover_image_url,availability_status,owner_id',
          { count: 'exact' },
        )
        .eq('is_active', true)
        .neq('availability_status', 'removed')

      if (params.availability === 'all') {
        query = query.neq('availability_status', 'removed')
      } else {
        const selectedAvailability = BOOK_AVAILABILITY_STATUSES.includes(
          (params.availability || '') as (typeof BOOK_AVAILABILITY_STATUSES)[number],
        )
          ? params.availability!
          : 'available'
        query = query.eq('availability_status', selectedAvailability)
      }

      if (safeTerm) {
        query = query.or(
          `title.ilike.%${safeTerm}%,author.ilike.%${safeTerm}%,isbn.ilike.%${safeTerm}%,publisher.ilike.%${safeTerm}%,category.ilike.%${safeTerm}%`,
        )
      }

      if (params.category && BOOK_CATEGORIES.includes(params.category as (typeof BOOK_CATEGORIES)[number])) {
        query = query.eq('category', params.category)
      }

      if (params.condition && ALL_BOOK_CONDITIONS.includes(params.condition as (typeof ALL_BOOK_CONDITIONS)[number])) {
        query = query.eq('condition', params.condition)
      }

      if (params.sharingType && SHARING_TYPES.includes(params.sharingType as (typeof SHARING_TYPES)[number])) {
        query = query.eq('sharing_type', params.sharingType)
      }

      if (params.language) {
        query = query.ilike('language', `%${cleanSearchTerm(params.language, 60)}%`)
      }

      if (params.city) {
        query = query.ilike('city', `%${cleanSearchTerm(params.city, 60)}%`)
      }

      query = query.order(
        params.sort === 'alphabetical' ? 'title' : 'created_at',
        { ascending: params.sort === 'oldest' || params.sort === 'alphabetical' },
      )

      const result = await query.range((pageNumber - 1) * 12, pageNumber * 12 - 1)
      if (result.error) {
        error = true
      } else {
        books = (result.data ?? []) as ListedBook[]
        count = result.count ?? 0
        const ownerIds = [...new Set(books.map((book) => book.owner_id).filter(Boolean))]
        if (ownerIds.length) {
          const { data: publicOwners } = await supabase
            .from('owner_public_profiles')
            .select('id,full_name,city,country')
            .in('id', ownerIds)
          owners = new Map(
            (publicOwners ?? []).map((owner) => [
              owner.id,
              { full_name: owner.full_name, city: owner.city, country: owner.country },
            ]),
          )
        }
      }
    }
  }

  const pageHref = (page: number) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) {
      if (value && key !== 'page') query.set(key, value)
    }
    query.set('page', String(page))
    return `/explore?${query.toString()}`
  }

  const pageCount = Math.ceil(count / 12)
  const hasFilters = Boolean(
    params.q || params.category || params.condition || params.sharingType || params.city || (params.availability && params.availability !== 'available'),
  )

  return (
    <main>
      <section className="page-hero">
        <span className="eyebrow">
          <span className="eyebrow-dot" />
          The community shelf
        </span>
        <div className="explore-hero-row">
          <div>
            <h1>Find a book to take you somewhere.</h1>
            <p>
              Browse titles shared by readers in your community. Visitors can browse freely; adding or requesting a book requires signing in.
            </p>
          </div>
          <Link
            className="button button-primary"
            href={isSignedIn ? '/dashboard/books/add' : '/login?next=%2Fdashboard%2Fbooks%2Fadd'}
          >
            <Plus size={16} /> Share a book
          </Link>
        </div>
      </section>

      <section className="page-content">
        {!configured && <ConfigNotice />}

        {error && (
          <div className="config-callout" role="alert">
            <div>
              <strong>We couldn&apos;t load the library right now</strong>
              <p>There was a database error while fetching book listings. Please try again shortly.</p>
            </div>
          </div>
        )}

        <form className="filters" action="/explore">
          <input
            name="q"
            defaultValue={params.q}
            placeholder="Search by title, author, ISBN, or topic"
            aria-label="Search books"
          />
          <select name="category" defaultValue={params.category ?? ''} aria-label="Category">
            <option value="">All categories</option>
            {BOOK_CATEGORIES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <select name="condition" defaultValue={params.condition ?? ''} aria-label="Condition">
            <option value="">Any condition</option>
            {ALL_BOOK_CONDITIONS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <select name="sharingType" defaultValue={params.sharingType ?? ''} aria-label="Sharing type">
            <option value="">Any sharing type</option>
            {SHARING_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
          <select name="availability" defaultValue={params.availability ?? 'available'} aria-label="Availability">
            <option value="available">Available</option>
            <option value="all">All active listings</option>
            <option value="pending_request">Pending request</option>
            <option value="lent_out">Lent out</option>
            <option value="unavailable">Unavailable</option>
          </select>
          <input name="city" defaultValue={params.city} placeholder="City" aria-label="Filter by city" />
          <select name="sort" defaultValue={params.sort ?? 'recent'} aria-label="Sort books">
            <option value="recent">Recently added</option>
            <option value="alphabetical">Alphabetical</option>
            <option value="oldest">Oldest added</option>
          </select>
          <button className="button button-primary" type="submit">
            <Search size={16} /> Search
          </button>
        </form>

        {configured && !error && (
          <div className="explore-results-meta">
            <span>
              {count} {count === 1 ? 'book' : 'books'} found
            </span>
          </div>
        )}

        {books.length ? (
          <>
            <div className="book-grid">
              {books.map((book) => {
                const owner = owners.get(book.owner_id)
                return (
                  <article className="book-card" key={book.id}>
                    <Link href={`/books/${book.id}`} className="book-cover" aria-label={`View ${book.title}`}>
                      {book.cover_image_url ? (
                        <img
                          src={book.cover_image_url}
                          alt={`Cover of ${book.title}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <BookOpen size={36} />
                      )}
                    </Link>
                    <div className="book-info">
                      <div className="book-card-badges">
                        <span className="book-sharing-badge">{book.sharing_type || 'Borrow'}</span>
                        <span className="availability-label">
                          {String(book.availability_status).replaceAll('_', ' ')}
                        </span>
                      </div>
                      <h3>
                        <Link href={`/books/${book.id}`}>{book.title}</Link>
                      </h3>
                      <p>by {book.author}</p>
                      <div className="book-meta">
                        <span>{book.category}</span>
                        <span>{book.condition}</span>
                      </div>
                      <p className="book-owner-line">
                        Shared by {owner?.full_name || 'Community member'}
                      </p>
                      <p className="book-location-line">
                        <MapPin size={13} aria-hidden="true" />{' '}
                        {[book.city, book.state, book.country].filter(Boolean).join(', ') || 'Location not listed'}
                      </p>
                      <Link className="text-link" href={`/books/${book.id}`}>
                        View details <ArrowUpRight size={14} />
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>

            <nav className="pagination" aria-label="Book results pages">
              {pageNumber > 1 && (
                <Link className="button button-outline button-small" href={pageHref(pageNumber - 1)}>
                  <ChevronLeft size={15} /> Previous
                </Link>
              )}
              <span>
                Page {pageNumber}
                {pageCount ? ` of ${pageCount}` : ''}
              </span>
              {pageNumber < pageCount && (
                <Link className="button button-outline button-small" href={pageHref(pageNumber + 1)}>
                  Next <ChevronRight size={15} />
                </Link>
              )}
            </nav>
          </>
        ) : configured && !error ? (
          <div className="empty-card">
            <div className="empty-icon">
              <BookOpen size={21} />
            </div>
            <h3>{hasFilters ? 'No books match those filters' : 'No books have been shared yet'}</h3>
            <p>
              {hasFilters
                ? 'Try another search term or clear your filters to see more books.'
                : 'When readers list books for sharing, they will appear here.'}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 17 }}>
              {hasFilters && (
                <Link className="button button-outline button-small" href="/explore" style={{ marginTop: 0 }}>
                  Clear filters
                </Link>
              )}
              <Link
                className="button button-primary button-small"
                href={isSignedIn ? '/dashboard/books/add' : '/login?next=%2Fdashboard%2Fbooks%2Fadd'}
                style={{ marginTop: 0 }}
              >
                <Plus size={15} /> Share a book
              </Link>
            </div>
          </div>
        ) : null}
      </section>
    </main>
  )
}

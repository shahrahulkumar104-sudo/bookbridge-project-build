import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, BookOpen, ChevronLeft, ChevronRight, MapPin, Search } from 'lucide-react'
import { DemoBookCover } from '@/components/bookbridge/demo-book-cover'
import { demoCategories, listDemoBooks } from '@/lib/demo-data'

export const metadata: Metadata = {
  title: 'Demo library',
  description: 'Browse fictional sample listings and try the BookBridge lending workflow in an isolated demo.',
}

type SearchParams = Promise<{ q?: string; category?: string; condition?: string; city?: string; availability?: string; sort?: string; page?: string }>
const conditions = ['New', 'Like New', 'Very Good', 'Good', 'Acceptable']

export default async function DemoLibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const pageNumber = Math.max(1, Math.min(100, Number.parseInt(params.page ?? '1', 10) || 1))
  const availability = ['available', 'pending_request', 'lent_out', 'unavailable', 'all'].includes(params.availability ?? '') ? params.availability : 'available'
  const { books, owners, count, error } = await listDemoBooks({
    search: params.q,
    category: params.category,
    condition: params.condition,
    city: params.city,
    availability,
    sort: params.sort,
    page: pageNumber,
    pageSize: 12,
  })
  const pageCount = Math.ceil(count / 12)
  const pageHref = (page: number) => {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(params)) if (value && key !== 'page') query.set(key, value)
    query.set('page', String(page))
    return `/demo?${query.toString()}`
  }

  return (
    <main>
      <section className="demo-page-hero">
        <div className="demo-page-hero-copy">
          <span className="eyebrow"><span className="eyebrow-dot" />A public, fictional sample shelf</span>
          <h1>Find a book to take you somewhere.</h1>
          <p>Explore 36 demo listings across every subject shelf. Search, filter, and open a sample book to try a real, demo-only borrow request.</p>
          <div className="demo-hero-links">
            <Link className="button button-primary" href="/demo/dashboard">Open the sample dashboard <ArrowRight size={16} /></Link>
            <span>All demo actions stay separate from real accounts and listings.</span>
          </div>
        </div>
        <div className="demo-hero-note">
          <span className="demo-note-label">How this works</span>
          <p>Each listing is fictional. Borrow requests and status changes are saved in dedicated demo tables, never in the live member tables.</p>
          <div className="demo-note-footer"><BookOpen size={17} /><span>36 sample books · 10 sample readers</span></div>
        </div>
      </section>

      <section className="page-content demo-library-content">
        <form className="filters demo-library-filters" action="/demo">
          <label className="sr-only" htmlFor="demo-search">Search the demo shelf</label>
          <input id="demo-search" name="q" defaultValue={params.q} placeholder="Search title, author, ISBN, or topic" />
          <label className="sr-only" htmlFor="demo-category">Category</label>
          <select id="demo-category" name="category" defaultValue={params.category ?? ''}>
            <option value="">All categories</option>
            {demoCategories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <label className="sr-only" htmlFor="demo-condition">Book condition</label>
          <select id="demo-condition" name="condition" defaultValue={params.condition ?? ''}>
            <option value="">Any condition</option>
            {conditions.map((condition) => <option key={condition} value={condition}>{condition}</option>)}
          </select>
          <label className="sr-only" htmlFor="demo-availability">Availability</label>
          <select id="demo-availability" name="availability" defaultValue={availability}>
            <option value="available">Available</option>
            <option value="all">All sample listings</option>
            <option value="pending_request">Pending request</option>
            <option value="lent_out">Lent out</option>
            <option value="unavailable">Unavailable</option>
          </select>
          <label className="sr-only" htmlFor="demo-city">City</label>
          <input id="demo-city" name="city" defaultValue={params.city} placeholder="Filter by sample city" />
          <label className="sr-only" htmlFor="demo-sort">Sort books</label>
          <select id="demo-sort" name="sort" defaultValue={params.sort ?? 'recent'}>
            <option value="recent">Recently added</option>
            <option value="alphabetical">Alphabetical</option>
            <option value="oldest">Oldest added</option>
          </select>
          <button className="button button-primary" type="submit"><Search size={16} /> Search shelf</button>
        </form>

        <div className="demo-results-head">
          <div><span className="section-kicker">Fictional sample listings</span><h2>{count} books on the shelf</h2></div>
          <p>Demo covers and reader profiles are clearly marked. Contact details stay hidden unless a sample request is approved.</p>
        </div>

        {error ? (
          <div className="config-callout" role="alert"><div><strong>The demo shelf is temporarily unavailable.</strong><p>Please try again in a moment.</p></div></div>
        ) : books.length ? (
          <>
            <div className="book-grid demo-book-grid">
              {books.map((book) => (
                <article className="book-card demo-book-card" key={book.id}>
                  <Link className="demo-cover-link" href={`/demo/books/${book.id}`} aria-label={`View ${book.title} by ${book.author}`}>
                    <DemoBookCover title={book.title} author={book.author} category={book.category} style={book.cover_style} />
                    <span className="demo-cover-badge">Demo cover</span>
                  </Link>
                  <div className="book-info">
                    <div className="demo-book-type">{book.category}</div>
                    <h3><Link href={`/demo/books/${book.id}`}>{book.title}</Link></h3>
                    <p>by {book.author}</p>
                    <div className="book-meta"><span>{book.condition}</span><span className={`availability-label demo-status-${book.availability_status}`}>{book.availability_status.replaceAll('_', ' ')}</span></div>
                    <p className="demo-owner-line">Shared by {owners.get(book.owner_id) ?? 'Sample reader'}</p>
                    <p className="demo-location-line"><MapPin size={13} aria-hidden="true" /> {[book.city, book.state].join(', ')}</p>
                    <Link className="text-link" href={`/demo/books/${book.id}`}>View sample details <ArrowRight size={14} /></Link>
                  </div>
                </article>
              ))}
            </div>
            <nav className="pagination" aria-label="Demo book pages">
              {pageNumber > 1 && <Link className="button button-outline button-small" href={pageHref(pageNumber - 1)}><ChevronLeft size={15} /> Previous</Link>}
              <span>Page {pageNumber}{pageCount ? ` of ${pageCount}` : ''}</span>
              {pageNumber < pageCount && <Link className="button button-outline button-small" href={pageHref(pageNumber + 1)}>Next <ChevronRight size={15} /></Link>}
            </nav>
          </>
        ) : (
          <div className="empty-card"><div className="empty-icon"><BookOpen size={21} /></div><h3>{params.q || params.category || params.city ? 'No sample books match those filters' : 'The demo shelf is empty'}</h3><p>Try a different topic or clear your filters to browse the full sample collection.</p><Link className="button button-outline button-small" href="/demo">Clear filters</Link></div>
        )}
      </section>
    </main>
  )
}

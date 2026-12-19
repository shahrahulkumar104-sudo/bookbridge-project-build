import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, BookOpen, Compass, HeartHandshake, Leaf, Search, ShieldCheck, Sparkles } from 'lucide-react'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { BOOK_CATEGORIES } from '@/lib/books'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const connected = hasSupabaseConfig()
  let books: Array<{
    id: string
    title: string
    author: string
    category: string
    condition: string
    sharing_type: string | null
    cover_image_url: string | null
    city: string | null
    country: string | null
    owner_id: string
  }> = []
  let owners = new Map<string, string>()
  let loadFailed = false

  if (connected) {
    const supabase = await createClient()
    if (supabase) {
      const result = await supabase
        .from('books')
        .select('id,title,author,category,condition,sharing_type,cover_image_url,city,country,owner_id')
        .eq('is_active', true)
        .eq('availability_status', 'available')
        .order('created_at', { ascending: false })
        .limit(4)

      books = result.data ?? []
      loadFailed = Boolean(result.error)

      if (!result.error && books.length) {
        const { data: publicOwners } = await supabase
          .from('owner_public_profiles')
          .select('id,full_name')
          .in('id', [...new Set(books.map((book) => book.owner_id))])
        owners = new Map((publicOwners ?? []).map((owner) => [owner.id, owner.full_name]))
      }
    }
  }

  return (
    <main>
      <section className="hero">
        <div>
          <span className="eyebrow">
            <span className="eyebrow-dot" />A community bookshelf
          </span>
          <h1>
            Don&apos;t let good books <em>gather dust.</em>
          </h1>
          <p className="hero-copy">
            Discover books around you, borrow from fellow readers, and share the knowledge you already own. Make reading accessible to everyone.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/explore">
              Explore books <ArrowRight size={17} />
            </Link>
            <Link className="button button-outline" href="/login?next=%2Fdashboard%2Fbooks%2Fadd">
              Share your books
            </Link>
          </div>
          <div className="hero-note">
            <ShieldCheck size={15} /> Your contact details stay private until a request is approved.
          </div>
        </div>
        <div className="hero-art">
          <Image
            className="hero-image"
            src="/images/bookbridge-library.png"
            alt="Sunlit community library with shelves full of books"
            width={1200}
            height={800}
            priority
          />
          <div className="hero-art-overlay">
            <div>
              <strong>Pass a story along.</strong>
              <span>One shared book can open a new world.</span>
            </div>
            <span className="hero-art-tag">Read · Share · Repeat</span>
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 16 }}>
        <div className="section-inner">
          <form className="search-panel" action="/explore">
            <Search size={20} aria-hidden="true" />
            <input name="q" aria-label="Search books" placeholder="Search by title, author, ISBN, or topic" />
            <select className="search-select" name="category" aria-label="Choose a category">
              <option value="">All categories</option>
              {BOOK_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <button className="button button-primary" type="submit">
              Find a book
            </button>
          </form>
          <div className="popular-search">
            <span>Popular shelves:</span>
            <Link className="chip" href="/explore?category=Literature">
              Literature
            </Link>
            <Link className="chip" href="/explore?category=Computer%20Science">
              Computer science
            </Link>
            <Link className="chip" href="/explore?category=Competitive%20Exams">
              Exam prep
            </Link>
            <Link className="chip" href="/explore?category=Fiction">
              Fiction
            </Link>
          </div>
          {!connected && <ConfigNotice compact />}
        </div>
      </section>

      <section className="section" style={{ paddingTop: 30 }}>
        <div className="section-inner">
          <div className="section-head">
            <div>
              <span className="section-kicker">Find your next read</span>
              <h2>Books worth passing on</h2>
              <p className="section-intro">
                Every listing comes from a real neighbor. Explore what&apos;s available, then meet the reader behind the book.
              </p>
            </div>
            <Link className="text-link" href="/explore">
              Browse the library <ArrowRight size={15} />
            </Link>
          </div>

          {loadFailed ? (
            <div className="config-callout" role="alert">
              <div>
                <strong>Library listings couldn&apos;t be loaded.</strong>
                <p>Please try again later.</p>
              </div>
            </div>
          ) : books.length ? (
            <div className="book-grid">
              {books.map((book) => (
                <article className="book-card" key={book.id}>
                  <Link href={`/books/${book.id}`} className="book-cover" aria-label={`View ${book.title}`}>
                    {book.cover_image_url ? (
                      <img
                        src={book.cover_image_url}
                        alt={`Cover of ${book.title}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <BookOpen size={34} />
                    )}
                  </Link>
                  <div className="book-info">
                    <div className="book-card-badges">
                      <span className="book-sharing-badge">{book.sharing_type || 'Borrow'}</span>
                      <span className="availability-label">Available</span>
                    </div>
                    <h3>
                      <Link href={`/books/${book.id}`}>{book.title}</Link>
                    </h3>
                    <p>by {book.author}</p>
                    <p>Shared by {owners.get(book.owner_id) || 'A community reader'}</p>
                    <div className="book-meta">
                      <span>{book.category}</span>
                      <span>{book.condition}</span>
                    </div>
                    <p>{[book.city, book.country].filter(Boolean).join(', ') || 'Location not listed'}</p>
                    <Link className="text-link" href={`/books/${book.id}`}>
                      View details <ArrowRight size={14} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="empty-card">
              <div className="empty-icon">
                <BookOpen size={21} />
              </div>
              <h3>{connected ? 'No books have been shared yet' : 'The community shelf is ready'}</h3>
              <p>
                {connected
                  ? 'When readers list books for sharing, they will appear here.'
                  : 'There are no connected listings to show yet. Once the library is connected, recently shared books will appear here.'}
              </p>
              <Link className="button button-outline button-small" href="/explore">
                Open explore
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="section" style={{ background: 'var(--muted)' }}>
        <div className="section-inner">
          <div className="section-head">
            <div>
              <span className="section-kicker">Simple by design</span>
              <h2>Good books travel in three steps</h2>
            </div>
            <Link className="text-link" href="/how-it-works">
              See how it works <ArrowRight size={15} />
            </Link>
          </div>
          <div className="steps-grid">
            <article className="step">
              <span className="step-number">01</span>
              <h3>Discover</h3>
              <p>Search for books that readers in your community are happy to lend.</p>
            </article>
            <article className="step">
              <span className="step-number">02</span>
              <h3>Request</h3>
              <p>Tell the owner what you&apos;re looking for and how long you&apos;d like to borrow it.</p>
            </article>
            <article className="step">
              <span className="step-number">03</span>
              <h3>Connect</h3>
              <p>After approval, coordinate the handoff directly and enjoy your next read.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-inner">
          <div className="section-head">
            <div>
              <span className="section-kicker">Why share?</span>
              <h2>A little generosity goes a long way</h2>
            </div>
          </div>
          <div className="why-strip">
            <span className="why-item">
              <HeartHandshake size={19} /> Neighbors helping neighbors
            </span>
            <span className="why-item">
              <Compass size={19} /> Discover beyond your own shelf
            </span>
            <span className="why-item">
              <Leaf size={19} /> More reading, less waste
            </span>
            <span className="why-item">
              <Sparkles size={19} /> Knowledge within reach
            </span>
          </div>
          <div className="cta-band" style={{ marginTop: 52 }}>
            <div>
              <h2>Your bookshelf could be someone&apos;s next big idea.</h2>
              <p>Share a book and make room for its next chapter.</p>
            </div>
            <Link className="button" href="/login?next=%2Fdashboard%2Fbooks%2Fadd">
              Share a book <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

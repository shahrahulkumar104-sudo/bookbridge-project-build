import Link from 'next/link'
import { ArrowLeft, BookOpen } from 'lucide-react'

export default function BookNotFound() {
  return (
    <main>
      <section className="page-content" style={{ paddingTop: 64 }}>
        <div className="empty-card">
          <div className="empty-icon">
            <BookOpen size={22} />
          </div>
          <h1>Book not found</h1>
          <p>
            This listing may have been removed, marked inactive, or the link may be incorrect.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
            <Link className="button button-primary button-small" href="/explore" style={{ marginTop: 0 }}>
              <ArrowLeft size={15} /> Back to explore
            </Link>
            <Link className="button button-outline button-small" href="/dashboard/books" style={{ marginTop: 0 }}>
              My books
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}

import Link from 'next/link'
import { ArrowLeft, BookOpen, Plus } from 'lucide-react'

export default function BookDashboardNotFound() {
  return (
    <main className="page-content" style={{ paddingTop: 64 }}>
      <div className="empty-card">
        <div className="empty-icon">
          <BookOpen size={22} />
        </div>
        <h1>Book dashboard not found</h1>
        <p>
          This book does not exist, may have been deleted, or belongs to another member.
        </p>
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 18 }}>
          <Link className="button button-primary button-small" href="/explore" style={{ marginTop: 0 }}>
            <ArrowLeft size={15} /> Back to Books
          </Link>
          <Link className="button button-outline button-small" href="/dashboard/books" style={{ marginTop: 0 }}>
            My Books
          </Link>
          <Link className="button button-outline button-small" href="/dashboard/books/add" style={{ marginTop: 0 }}>
            <Plus size={15} /> Add Another Book
          </Link>
        </div>
      </div>
    </main>
  )
}

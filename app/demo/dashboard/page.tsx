import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Bell, BookOpen, Check, Clock3, History, Repeat2 } from 'lucide-react'
import { DemoRequestActions, DemoReturnAction } from '@/components/bookbridge/demo-workflow-actions'
import { getDemoDashboardData } from '@/lib/demo-data'

export const metadata: Metadata = {
  title: 'Demo dashboard',
  description: 'Explore sample borrow requests, lending history, notifications, and reviews in the BookBridge demo.',
}

export default async function DemoDashboardPage() {
  const { books, profiles, requests, transactions, notifications, reviews, error } = await getDemoDashboardData()
  const profileNames = new Map(profiles.map((profile: any) => [profile.id, profile.full_name]))
  const bookTitles = new Map(books.map((book: any) => [book.id, book.title]))
  const pendingRequests = requests.filter((request: any) => request.status === 'pending')
  const activeTransactions = transactions.filter((transaction: any) => transaction.status === 'active')
  const completedTransactions = transactions.filter((transaction: any) => transaction.status === 'completed')
  const approvedRequests = requests.filter((request: any) => request.status === 'approved').length
  const availableBooks = books.filter((book: any) => book.availability_status === 'available').length
  const unreadNotifications = notifications.filter((notification: any) => !notification.is_read).length

  return (
    <main className="demo-dashboard-page">
      <div className="demo-dashboard-wrap">
        <div className="demo-dashboard-topline">
          <Link className="text-link" href="/demo"><ArrowLeft size={15} /> Back to sample shelf</Link>
          <span className="demo-shared-state"><span className="demo-live-dot" />Shared demo state</span>
        </div>
        <header className="demo-dashboard-heading">
          <span className="eyebrow"><span className="eyebrow-dot" />Fictional data · safe to explore</span>
          <h1>Community dashboard</h1>
          <p>See the full borrow lifecycle with sample readers and books. Try approving, declining, or returning a demo loan; every change is saved only to isolated demo records.</p>
        </header>

        {error && <div className="config-callout" role="alert"><div><strong>Some sample data could not be loaded.</strong><p>Refresh the dashboard to try again.</p></div></div>}

        <section className="demo-stats" aria-label="Demo library summary">
          <article className="demo-stat"><span><BookOpen size={17} /> Sample books</span><strong>{books.length}</strong><small>Across 13 subject areas</small></article>
          <article className="demo-stat"><span><BookOpen size={17} /> Available books</span><strong>{availableBooks}</strong><small>Ready for a sample request</small></article>
          <article className="demo-stat"><span><Clock3 size={17} /> Pending requests</span><strong>{pendingRequests.length}</strong><small>Awaiting a sample response</small></article>
          <article className="demo-stat"><span><Check size={17} /> Approved requests</span><strong>{approvedRequests}</strong><small>Accepted by sample owners</small></article>
          <article className="demo-stat"><span><Repeat2 size={17} /> Active lending</span><strong>{activeTransactions.length}</strong><small>Currently on loan</small></article>
          <article className="demo-stat"><span><History size={17} /> Completed returns</span><strong>{completedTransactions.length}</strong><small>Sample loans completed</small></article>
        </section>

        <div className="demo-dashboard-columns">
          <section className="demo-dashboard-panel" aria-labelledby="requests-heading">
            <div className="demo-panel-heading"><div><span className="section-kicker">Borrow workflow</span><h2 id="requests-heading">Incoming requests</h2></div><span className="demo-count-pill">{pendingRequests.length} pending</span></div>
            {pendingRequests.length ? <div className="demo-record-list">
              {pendingRequests.map((request: any) => (
                <article className="demo-record" key={request.id}>
                  <div className="demo-record-top"><div><strong>{bookTitles.get(request.book_id) ?? 'Sample book'}</strong><span>{profileNames.get(request.requester_id) ?? 'Sample reader'} wants to borrow from {profileNames.get(request.owner_id) ?? 'Sample owner'}</span></div><span className="demo-status-chip demo-status-pending">Pending</span></div>
                  <p className="demo-record-message">&ldquo;{request.message}&rdquo;</p>
                  <div className="demo-record-meta"><span>{request.requested_duration_days} days</span><span>Return by {request.expected_return_date}</span></div>
                  <DemoRequestActions requestId={request.id} />
                </article>
              ))}
            </div> : <div className="demo-empty-state"><Check size={18} /><p>No pending sample requests right now. Submit one from an available book detail page.</p><Link className="text-link" href="/demo">Browse sample books <ArrowRight size={14} /></Link></div>}
          </section>

          <section className="demo-dashboard-panel" aria-labelledby="notifications-heading">
            <div className="demo-panel-heading"><div><span className="section-kicker">Recent activity</span><h2 id="notifications-heading">Notifications</h2></div><span className="demo-count-pill">{unreadNotifications} unread</span></div>
            <div className="demo-notification-list">
              {notifications.slice(0, 8).map((notification: any) => (
                <article className={`demo-notification ${notification.is_read ? '' : 'demo-notification-unread'}`} key={notification.id}>
                  <span className="demo-notification-icon"><Bell size={15} /></span>
                  <div><strong>{notification.title}</strong><p>{notification.message}</p><small>{profileNames.get(notification.user_id) ?? 'Sample reader'} · {new Date(notification.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</small></div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <section className="demo-dashboard-panel demo-transactions-panel" aria-labelledby="lending-heading">
          <div className="demo-panel-heading"><div><span className="section-kicker">Shared bookshelf</span><h2 id="lending-heading">Lending history</h2></div><span className="demo-count-pill">{transactions.length} sample loans</span></div>
          <div className="demo-transaction-list">
            {transactions.map((transaction: any) => (
              <article className="demo-transaction-row" key={transaction.id}>
                <div className="demo-transaction-icon"><BookOpen size={17} /></div>
                <div className="demo-transaction-main"><strong>{bookTitles.get(transaction.book_id) ?? 'Sample book'}</strong><span>{profileNames.get(transaction.owner_id) ?? 'Owner'} → {profileNames.get(transaction.borrower_id) ?? 'Borrower'}</span></div>
                <span className={`demo-status-chip demo-status-${transaction.status}`}>{transaction.status.replaceAll('_', ' ')}</span>
                <div className="demo-transaction-dates"><span>Started {transaction.start_date}</span><span>Due {transaction.expected_return_date}</span></div>
                {transaction.status === 'active' && <DemoReturnAction transactionId={transaction.id} />}
              </article>
            ))}
          </div>
          <div className="demo-available-summary"><span><BookOpen size={16} /> {availableBooks} sample books currently available</span><Link className="text-link" href="/demo">Browse the shelf <ArrowRight size={14} /></Link></div>
        </section>

        <section className="demo-dashboard-panel" aria-labelledby="reviews-heading">
          <div className="demo-panel-heading"><div><span className="section-kicker">After the handoff</span><h2 id="reviews-heading">Reader reviews</h2></div><span className="demo-count-pill">{reviews.length} reviews</span></div>
          <div className="demo-review-grid">
            {reviews.map((review: any) => (
              <article className="demo-review-card" key={review.id}>
                <div className="demo-review-score" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}<span>{` ${review.rating}/5`}</span></div>
                <p>&ldquo;{review.comment}&rdquo;</p>
                <small>{profileNames.get(review.reviewer_id) ?? 'Reader'} on {bookTitles.get(review.book_id) ?? 'a sample book'}</small>
              </article>
            ))}
          </div>
        </section>

        <div className="demo-dashboard-footer"><span>This public dashboard uses only synthetic demo records. Actions are shared with other demo visitors.</span><Link className="text-link" href="/demo">Return to the library <ArrowRight size={14} /></Link></div>
      </div>
    </main>
  )
}

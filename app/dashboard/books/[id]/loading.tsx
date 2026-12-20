export default function BookDashboardLoading() {
  return (
    <main className="page-content" style={{ paddingTop: 40 }} aria-busy="true" aria-label="Loading book dashboard">
      <div className="skeleton skeleton-pill" />
      <div className="skeleton skeleton-heading" style={{ marginTop: 18 }} />
      <div className="book-dash-grid" style={{ marginTop: 28 }}>
        <div>
          <div className="skeleton" style={{ height: 420, borderRadius: 18 }} />
        </div>
        <div>
          <div className="skeleton" style={{ height: 340, borderRadius: 16 }} />
        </div>
      </div>
    </main>
  )
}

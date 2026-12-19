export default function ExploreLoading() {
  return (
    <main>
      <section className="page-hero">
        <div className="skeleton skeleton-pill" />
        <div className="skeleton skeleton-heading" />
        <div className="skeleton skeleton-text" />
      </section>
      <section className="page-content">
        <div className="skeleton skeleton-filters" />
        <div className="book-grid" aria-busy="true" aria-label="Loading books">
          {Array.from({ length: 8 }).map((_, index) => (
            <div className="book-card" key={index}>
              <div className="skeleton skeleton-cover" />
              <div className="book-info">
                <div className="skeleton skeleton-pill" style={{ width: '55%', marginBottom: 10 }} />
                <div className="skeleton skeleton-line" style={{ width: '85%', height: 20, marginBottom: 8 }} />
                <div className="skeleton skeleton-line" style={{ width: '60%', marginBottom: 12 }} />
                <div className="skeleton skeleton-line" style={{ width: '70%' }} />
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  )
}

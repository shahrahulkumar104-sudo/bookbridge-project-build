const coverStyles: Record<string, string> = {
  forest: 'demo-book-cover-forest',
  amber: 'demo-book-cover-amber',
  paper: 'demo-book-cover-paper',
  night: 'demo-book-cover-night',
}

export function DemoBookCover({ title, author, category, style = 'forest', large = false }: {
  title: string
  author: string
  category: string
  style?: string
  large?: boolean
}) {
  return (
    <div className={`demo-book-cover ${coverStyles[style] ?? coverStyles.forest} ${large ? 'demo-book-cover-large' : ''}`} aria-hidden="true">
      <span className="demo-book-cover-kicker">BookBridge · Demo edition</span>
      <span className="demo-book-cover-title">{title}</span>
      <span className="demo-book-cover-rule" />
      <span className="demo-book-cover-category">{category}</span>
      <span className="demo-book-cover-author">{author}</span>
    </div>
  )
}

import { CircleAlert } from 'lucide-react'

export function ConfigNotice({ compact = false }: { compact?: boolean }) {
  return (
    <aside className="config-callout" role="status">
      <CircleAlert size={19} aria-hidden="true" />
      <div>
        <strong>{compact ? 'Live library is not connected yet' : 'BookBridge is waiting for its library connection'}</strong>
        <p>Browsing is open, but live listings, Google sign-in, and lending actions need a Supabase project. No books or community statistics are being made up. The app is prepared to connect when you choose to configure it.</p>
      </div>
    </aside>
  )
}

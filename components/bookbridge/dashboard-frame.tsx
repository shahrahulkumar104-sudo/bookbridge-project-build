import Link from 'next/link'
import {
  Bell,
  BookOpen,
  HandHeart,
  History,
  Inbox,
  Plus,
  Settings,
  UserRound,
} from 'lucide-react'

const navigation = [
  ['/dashboard', 'Overview'],
  ['/dashboard/books', 'My books'],
  ['/dashboard/books/add', 'Add a book'],
  ['/dashboard/incoming-requests', 'Incoming requests'],
  ['/dashboard/my-requests', 'My requests'],
  ['/dashboard/lending-history', 'Lending history'],
  ['/dashboard/notifications', 'Notifications'],
  ['/dashboard/profile', 'Profile'],
  ['/dashboard/settings', 'Account settings'],
] as const

export function DashboardFrame({
  children,
  active,
}: {
  children: React.ReactNode
  active: string
}) {
  const icons = [
    <UserRound key="o" size={16} />,
    <BookOpen key="b" size={16} />,
    <Plus key="a" size={16} />,
    <Inbox key="i" size={16} />,
    <HandHeart key="r" size={16} />,
    <History key="h" size={16} />,
    <Bell key="n" size={16} />,
    <UserRound key="p" size={16} />,
    <Settings key="s" size={16} />,
  ]

  return (
    <main className="dashboard-layout">
      <nav className="dashboard-sidebar" aria-label="Dashboard navigation">
        {navigation.map(([href, label], index) => {
          const itemKey = href === '/dashboard' ? '' : href.replace('/dashboard/', '')
          return (
            <Link
              key={href}
              href={href}
              aria-current={active === itemKey ? 'page' : undefined}
            >
              {icons[index]} {label}
            </Link>
          )
        })}
      </nav>
      <section className="dashboard-main">{children}</section>
    </main>
  )
}

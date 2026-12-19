'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { BookOpen, Menu, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { SignOutButton } from '@/components/bookbridge/sign-out-button'

const links = [
  { href: '/', label: 'Home' },
  { href: '/explore', label: 'Explore books' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/about', label: 'About' },
]

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  useEffect(() => {
    const supabase = createClient()
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event:AuthChangeEvent, session:Session|null) => setSignedIn(Boolean(session?.user)))
    return () => subscription.unsubscribe()
  }, [])
  return (
    <header className="site-header">
      <div className="nav-wrap">
        <Link className="brand" href="/" aria-label="BookBridge home">
          <span className="brand-mark"><BookOpen size={19} strokeWidth={2.1} /></span>
          <span>BookBridge</span>
        </Link>
        <nav className="nav-links" aria-label="Main navigation">
          {links.map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        </nav>
        <div className="nav-actions">
          {signedIn ? <><Link className="button button-primary button-small" href="/dashboard/books/add">Add a book</Link><Link className="button button-outline button-small" href="/dashboard">Dashboard</Link><SignOutButton/></> : <><Link className="button button-outline button-small" href="/login">Log in</Link><Link className="button button-primary button-small" href="/login?next=%2Fdashboard">Join the community</Link></>}
        </div>
        <button className="mobile-toggle" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && <nav className="mobile-nav" aria-label="Mobile navigation">
        {links.map((link) => <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</Link>)}
        {signedIn ? <><Link href="/dashboard/books/add" onClick={() => setOpen(false)}>Add a book</Link><Link href="/dashboard" onClick={() => setOpen(false)}>Dashboard</Link><SignOutButton/></> : <Link href="/login" onClick={() => setOpen(false)}>Log in or join</Link>}
      </nav>}
    </header>
  )
}

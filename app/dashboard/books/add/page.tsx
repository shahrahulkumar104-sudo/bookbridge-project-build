import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { UserRound } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { DashboardFrame } from '@/components/bookbridge/dashboard-frame'
import { AddBookForm } from '@/components/bookbridge/add-book-form'

export const metadata: Metadata = {
  title: 'Share a book',
  description: 'Add a book from your shelf to share with the BookBridge community.',
}

export default async function DashboardAddBookPage() {
  if (!hasSupabaseConfig()) {
    return (
      <DashboardFrame active="books/add">
        <h1>Share a book</h1>
        <p>Add a book you&apos;re happy to lend to someone nearby.</p>
        <ConfigNotice />
        <div className="empty-card">
          <div className="empty-icon">
            <UserRound size={21} />
          </div>
          <h3>Connect the library to continue</h3>
          <p>Sign-in and personal listings require your Supabase connection.</p>
          <Link className="button button-outline button-small" href="/login">
            Open sign in
          </Link>
        </div>
      </DashboardFrame>
    )
  }

  const supabase = await createClient()
  if (!supabase) redirect('/login?next=%2Fdashboard%2Fbooks%2Fadd')

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fdashboard%2Fbooks%2Fadd')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_profile_complete')
    .eq('id', user.id)
    .maybeSingle()

  if (!profile?.is_profile_complete) {
    redirect('/complete-profile?next=%2Fdashboard%2Fbooks%2Fadd')
  }

  return (
    <DashboardFrame active="books/add">
      <h1>Share a book</h1>
      <p>Add a book you&apos;re happy to lend, give away, or exchange with someone nearby.</p>
      <AddBookForm />
    </DashboardFrame>
  )
}

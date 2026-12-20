import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { UserRound } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { DashboardFrame } from '@/components/bookbridge/dashboard-frame'
import { AddBookForm } from '@/components/bookbridge/add-book-form'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Edit book details' }

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function DashboardEditBookPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>
}) {
  const { id } = await searchParams

  if (!hasSupabaseConfig()) {
    return (
      <DashboardFrame active="books">
        <h1>Edit book details</h1>
        <p>Update the public listing. Your contact details remain private.</p>
        <ConfigNotice />
        <div className="empty-card">
          <div className="empty-icon">
            <UserRound size={21} />
          </div>
          <h3>Connect the library to continue</h3>
          <Link className="button button-outline button-small" href="/login">
            Open sign in
          </Link>
        </div>
      </DashboardFrame>
    )
  }

  const supabase = await createClient()
  if (!supabase) redirect('/login?next=%2Fdashboard%2Fbooks')

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fdashboard%2Fbooks')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_profile_complete')
    .eq('id', user.id)
    .maybeSingle()

  if (!profile?.is_profile_complete) {
    redirect('/complete-profile?next=%2Fdashboard%2Fbooks')
  }

  if (!id || !UUID_REGEX.test(id)) {
    redirect('/dashboard/books')
  }

  const { data: book } = await supabase
    .from('books')
    .select(
      'id,title,author,category,description,condition,sharing_type,availability_status,additional_notes,language,isbn,publisher,edition,publication_year,lending_duration_days,cover_image_url',
    )
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle()

  if (!book) redirect('/dashboard/books')

  return (
    <DashboardFrame active="books">
      <h1>Edit book details</h1>
      <p>Update the public listing. Your contact details remain private.</p>
      <AddBookForm book={book} />
    </DashboardFrame>
  )
}

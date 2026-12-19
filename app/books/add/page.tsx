import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { AddBookForm } from '@/components/bookbridge/add-book-form'

export const metadata: Metadata = {
  title: 'Add a book',
  description: 'Share a book from your shelf with the BookBridge community.',
}

export default async function AddBookPage() {
  if (!hasSupabaseConfig()) {
    return (
      <main>
        <section className="page-hero">
          <Link className="text-link" href="/explore">
            <ArrowLeft size={15} /> Back to explore
          </Link>
          <h1>Share a book</h1>
          <p>Connect your Supabase library configuration to list books.</p>
        </section>
        <section className="page-content">
          <ConfigNotice />
        </section>
      </main>
    )
  }

  const supabase = await createClient()
  if (!supabase) redirect('/login?next=%2Fbooks%2Fadd')

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=%2Fbooks%2Fadd')

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_profile_complete')
    .eq('id', user.id)
    .maybeSingle()

  if (!profile?.is_profile_complete) {
    redirect('/complete-profile?next=%2Fbooks%2Fadd')
  }

  return (
    <main>
      <section className="page-hero">
        <Link className="text-link" href="/explore">
          <ArrowLeft size={15} /> Back to explore
        </Link>
        <span className="eyebrow" style={{ marginTop: 14, display: 'inline-flex' }}>
          <span className="eyebrow-dot" />
          Share with your community
        </span>
        <h1>Share a book</h1>
        <p>Add a book from your shelf to give away, lend, or exchange with fellow readers.</p>
      </section>
      <section className="page-content">
        <AddBookForm />
      </section>
    </main>
  )
}

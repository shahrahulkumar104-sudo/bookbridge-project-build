import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { RequestABookClient } from '@/components/bookbridge/request-a-book-client'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Request a Book',
  description: 'Search BookBridge for a book you need or submit a request to book owners.',
}

export default async function RequestABookPage() {
  if (!hasSupabaseConfig()) {
    return (
      <main>
        <section className="page-hero">
          <Link className="text-link" href="/explore">
            <ArrowLeft size={15} /> Back to Explore
          </Link>
          <h1>Request a Book</h1>
          <p>Connect Supabase to search and submit book requests.</p>
        </section>
        <section className="page-content">
          <ConfigNotice />
        </section>
      </main>
    )
  }

  const supabase = await createClient()
  let userPrefill = {
    signedIn: false,
    profileComplete: false,
    userId: null as string | null,
    fullName: '',
    contact: '',
  }

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name,email,whatsapp_number,is_profile_complete')
        .eq('id', user.id)
        .maybeSingle()

      userPrefill = {
        signedIn: true,
        profileComplete: Boolean(profile?.is_profile_complete),
        userId: user.id,
        fullName: profile?.full_name || '',
        contact: profile?.whatsapp_number || profile?.email || user.email || '',
      }
    }
  }

  return (
    <main>
      <section className="page-hero">
        <Link className="text-link" href="/explore">
          <ArrowLeft size={15} /> Back to Explore
        </Link>
        <span className="eyebrow" style={{ marginTop: 14, display: 'inline-flex' }}>
          <span className="eyebrow-dot" />
          Community book requests
        </span>
        <h1>Request a Book</h1>
        <p>
          Search our collection first to request directly from an owner, or submit a general request if the book isn&apos;t listed yet.
        </p>
      </section>
      <section className="page-content">
        <RequestABookClient user={userPrefill} />
      </section>
    </main>
  )
}

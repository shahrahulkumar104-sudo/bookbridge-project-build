import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { ProfileForm } from '@/components/bookbridge/profile-form'

export const metadata: Metadata = { title: 'Complete your profile' }
export default async function CompleteProfilePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const destination = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
  if (hasSupabaseConfig()) {
    const supabase = await createClient()
    if (supabase) {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) redirect(`/login?next=${encodeURIComponent(`/complete-profile?next=${destination}`)}`)
      const { data: profile } = await supabase.from('profiles').select('full_name,mobile_number,whatsapp_number,country_code,city,state,country,bio,is_profile_complete').eq('id', user.id).maybeSingle()
      return <main><section className="page-hero"><span className="eyebrow"><span className="eyebrow-dot"/>One more thing</span><h1>Let&apos;s get your profile ready.</h1><p>Your contact details stay private and are only shared with the other person after a loan is approved.</p></section><section className="page-content"><ProfileForm initial={profile} destination={destination}/></section></main>
    }
  }
  return <main><section className="page-hero"><h1>Complete your profile</h1><p>A complete profile keeps lending safe and simple.</p></section><section className="page-content"><ConfigNotice/></section></main>
}

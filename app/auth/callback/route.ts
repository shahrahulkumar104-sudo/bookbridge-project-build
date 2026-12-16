import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const next = url.searchParams.get('next')
  const destination = next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard'
  const supabase = await createClient()
  if (!supabase || !code) return NextResponse.redirect(new URL('/login?error=auth_unavailable', url.origin))

  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) return NextResponse.redirect(new URL('/login?error=auth_callback', url.origin))

  if (destination === '/reset-password') return NextResponse.redirect(new URL(destination, url.origin))

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.redirect(new URL('/login?error=auth_callback', url.origin))
  const { data: profile } = await supabase.from('profiles').select('is_profile_complete').eq('id', user.id).maybeSingle()
  return NextResponse.redirect(new URL(profile?.is_profile_complete ? destination : `/complete-profile?next=${encodeURIComponent(destination)}`, url.origin))
}

'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ConfigNotice } from '@/components/bookbridge/config-notice'

export function LoginForm() {
  const params = useSearchParams()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const next = params.get('next') || '/dashboard'

  async function signIn() {
    const supabase = createClient()
    if (!supabase) return
    setBusy(true)
    setMessage('')
    const redirectUrl = new URL('/auth/callback', window.location.origin)
    redirectUrl.searchParams.set('next', next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard')
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || redirectUrl.toString() } })
    if (error) setMessage('Google sign-in could not be started. Please try again later.')
    setBusy(false)
  }

  return <div className="auth-wrap"><section className="auth-card"><span className="eyebrow"><span className="eyebrow-dot"/>Welcome to BookBridge</span><h1>Pass a good read along.</h1><p>Sign in to share your shelf, request a book, and keep track of every lending.</p><ConfigNotice compact />{message && <p role="alert">{message}</p>}<button className="button button-primary" type="button" disabled={busy || !createClient()} onClick={signIn}>{busy ? 'Connecting…' : 'Continue with Google'}</button><p style={{ fontSize: 12, textAlign: 'center', marginTop: 16 }}>Your phone and WhatsApp details are never shown publicly.</p></section></div>
}

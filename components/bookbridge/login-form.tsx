'use client'

import { useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { ConfigNotice } from '@/components/bookbridge/config-notice'

export function LoginForm() {
  const params = useSearchParams()
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const destination = params.get('next') || '/dashboard'
  const safeDestination = destination.startsWith('/') && !destination.startsWith('//') ? destination : '/dashboard'
  const configured = Boolean(createClient())

  function callbackUrl() {
    const url = new URL(process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || '/auth/callback', window.location.origin)
    url.searchParams.set('next', safeDestination)
    return url.toString()
  }

  async function signInWithGoogle() {
    const supabase = createClient()
    if (!supabase) return
    setBusy(true)
    setMessage('')
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    })
    if (error) {
      setMessage('Google sign-in could not be started. Please try again later.')
      setBusy(false)
    }
  }

  async function handleEmailAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const supabase = createClient()
    if (!supabase) {
      setMessage('The library connection is not configured yet.')
      return
    }

    setBusy(true)
    setMessage('')
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    const password = String(form.get('password') || '')

    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: callbackUrl(),
          data: { full_name: String(form.get('fullName') || '').trim() },
        },
      })
      if (error) {
        if (error.code === 'weak_password') setMessage('Choose a stronger password and try again.')
        else if (error.status === 429) setMessage('Too many attempts. Wait a little before trying again.')
        else setMessage('Account creation could not be completed. Check your details and try again.')
        setBusy(false)
        return
      }
      if (data.session) {
        router.replace(`/complete-profile?next=${encodeURIComponent(safeDestination)}`)
        router.refresh()
        return
      }
      setMessage('If this address is eligible, a confirmation link will arrive by email.')
      setBusy(false)
      return
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      if (error.code === 'email_not_confirmed') setMessage('Confirm your email address before signing in.')
      else if (error.status === 429) setMessage('Too many attempts. Wait a little before trying again.')
      else if (error.code === 'invalid_credentials') setMessage('Invalid email or password.')
      else setMessage('Sign-in could not be completed. Please try again.')
      setBusy(false)
      return
    }

    router.replace(safeDestination)
    router.refresh()
  }

  return <div className="auth-wrap"><section className="auth-card"><span className="eyebrow"><span className="eyebrow-dot"/>Welcome to BookBridge</span><h1>Pass a good read along.</h1><p>Sign in to share your shelf, request a book, and keep track of every lending.</p>{!configured && <ConfigNotice compact />}{message && <p role="status" aria-live="polite">{message}</p>}<button className="button button-primary" type="button" disabled={busy || !configured} onClick={signInWithGoogle}>{busy ? 'Connecting…' : 'Continue with Google'}</button><p className="auth-provider-note">Google sign-in must be enabled in your Supabase Auth settings. Email accounts require confirmation before lending actions.</p><div className="form-divider" aria-hidden="true"><span>or use email</span></div><button className="auth-mode-toggle" type="button" disabled={busy} onClick={() => { setMessage(''); setMode(mode === 'signin' ? 'signup' : 'signin') }}>{mode === 'signup' ? 'Already have an account? Sign in' : 'New to BookBridge? Create an account'}</button><form onSubmit={handleEmailAuth}>
    {mode === 'signup' && <><label htmlFor="fullName">Full name</label><input id="fullName" name="fullName" type="text" autoComplete="name" maxLength={120} required disabled={!configured || busy}/></>}
    <label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={!configured || busy}/>
    <label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required disabled={!configured || busy}/>
    <button className="button button-outline" type="submit" disabled={!configured || busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account with email' : 'Sign in with email'}</button>
  </form>{mode === 'signin' && <p style={{ fontSize: 13, textAlign: 'center', marginTop: 14 }}><Link className="text-link" href="/forgot-password">Forgot your password?</Link></p>}<p style={{ fontSize: 12, textAlign: 'center', marginTop: 16 }}>Your phone and WhatsApp details are never shown publicly.</p></section></div>
}

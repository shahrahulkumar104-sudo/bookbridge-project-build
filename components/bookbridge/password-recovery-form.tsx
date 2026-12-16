'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { ConfigNotice } from '@/components/bookbridge/config-notice'

type PasswordRecoveryFormProps = { mode: 'request' | 'update' }

export function PasswordRecoveryForm({ mode }: PasswordRecoveryFormProps) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'status' | 'alert'>('status')
  const [busy, setBusy] = useState(false)
  const configured = Boolean(createClient())

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const supabase = createClient()
    if (!supabase) {
      setMessageType('alert')
      setMessage('The library connection is not configured yet.')
      return
    }

    setBusy(true)
    setMessage('')
    const form = new FormData(event.currentTarget)

    if (mode === 'request') {
      const email = String(form.get('email') || '').trim()
      const redirectUrl = new URL(process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL || '/auth/callback', window.location.origin)
      redirectUrl.searchParams.set('next', '/reset-password')
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl.toString() })

      if (error && error.status === 429) {
        setMessageType('alert')
        setMessage('Too many requests. Wait a little before trying again.')
      } else {
        setMessageType('status')
        setMessage('If an account exists for that email, a password reset link will arrive shortly.')
      }
      setBusy(false)
      return
    }

    const password = String(form.get('password') || '')
    const confirmation = String(form.get('confirmation') || '')
    if (password !== confirmation) {
      setMessageType('alert')
      setMessage('Those passwords do not match.')
      setBusy(false)
      return
    }

    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setMessageType('alert')
      if (error.status === 429) setMessage('Too many attempts. Wait a little before trying again.')
      else if (error.code === 'weak_password') setMessage('Choose a stronger password and try again.')
      else setMessage('This reset link may have expired. Request a new one to continue.')
      setBusy(false)
      return
    }

    setMessageType('status')
    setMessage('Your password has been updated. You can now sign in with your new password.')
    setBusy(false)
    router.refresh()
  }

  return (
    <div className="auth-wrap">
      <section className="auth-card" aria-labelledby="recovery-title">
        <span className="eyebrow"><span className="eyebrow-dot" />BookBridge account</span>
        <h1 id="recovery-title">{mode === 'request' ? 'Find your way back.' : 'Choose a new password.'}</h1>
        <p>{mode === 'request' ? 'Enter the email address you used for BookBridge. We’ll send a secure link if an account matches.' : 'Use at least 8 characters. Your new password will replace the old one.'}</p>
        <ConfigNotice compact />
        {message && <p role={messageType === 'alert' ? 'alert' : 'status'} aria-live="polite">{message}</p>}
        <form onSubmit={handleSubmit}>
          {mode === 'request' ? (
            <>
              <label htmlFor="email">Email address</label>
              <input id="email" name="email" type="email" autoComplete="email" maxLength={254} required disabled={!configured || busy} />
              <button className="button button-primary" type="submit" disabled={!configured || busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
            </>
          ) : (
            <>
              <label htmlFor="password">New password</label>
              <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required disabled={!configured || busy} />
              <label htmlFor="confirmation">Confirm new password</label>
              <input id="confirmation" name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={128} required disabled={!configured || busy} />
              <button className="button button-primary" type="submit" disabled={!configured || busy}>{busy ? 'Updating…' : 'Update password'}</button>
            </>
          )}
        </form>
        <p style={{ fontSize: 13, textAlign: 'center', marginTop: 18 }}><Link className="text-link" href="/login">Back to sign in</Link></p>
      </section>
    </div>
  )
}

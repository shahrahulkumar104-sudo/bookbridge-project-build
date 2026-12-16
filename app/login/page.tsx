import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LoginForm } from '@/components/bookbridge/login-form'

export const metadata: Metadata = { title: 'Sign in' }
export default function LoginPage() {
  return <main><Suspense fallback={<div className="auth-wrap"><div className="auth-card">Loading sign-in…</div></div>}><LoginForm /></Suspense></main>
}

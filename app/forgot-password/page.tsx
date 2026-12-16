import type { Metadata } from 'next'
import { PasswordRecoveryForm } from '@/components/bookbridge/password-recovery-form'

export const metadata: Metadata = { title: 'Reset password' }

export default function ForgotPasswordPage() {
  return <main><PasswordRecoveryForm mode="request" /></main>
}

import type { Metadata } from 'next'
import { PasswordRecoveryForm } from '@/components/bookbridge/password-recovery-form'

export const metadata: Metadata = { title: 'Choose a new password' }

export default function ResetPasswordPage() {
  return <main><PasswordRecoveryForm mode="update" /></main>
}

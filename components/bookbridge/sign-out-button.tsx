'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function SignOutButton() {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const router=useRouter()
  async function signOut() {
    const supabase=createClient()
    if(!supabase){setError('The library connection is not configured.');return}
    setBusy(true)
    const {error}=await supabase.auth.signOut()
    if(error){setError('Could not sign out. Please try again.');setBusy(false);return}
    router.push('/');router.refresh()
  }
  return <div><button className="button button-outline button-small" type="button" disabled={busy} onClick={signOut}>{busy?'Signing out…':'Sign out'}</button>{error&&<p role="alert">{error}</p>}</div>
}

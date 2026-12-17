'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { DemoProfile } from '@/lib/demo-data'

export function DemoRequestForm({ bookId, ownerId, profiles }: { bookId: string; ownerId: string; profiles: DemoProfile[] }) {
  const router = useRouter()
  const [requesterId, setRequesterId] = useState(profiles.find((profile) => profile.id !== ownerId)?.id ?? '')
  const [duration, setDuration] = useState('14')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(true) }, [])
  const readers = profiles.filter((profile) => profile.id !== ownerId)

  async function submitRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const supabase = createClient()
    if (!supabase) {
      setStatus('The demo database is unavailable right now.')
      return
    }
    setBusy(true)
    setStatus('')
    const { error } = await supabase.rpc('demo_submit_request', {
      p_book_id: bookId,
      p_requester_id: requesterId,
      p_message: message.trim(),
      p_duration_days: Number(duration),
    })
    setBusy(false)
    if (error) {
      setStatus(error.message.includes('no longer available') ? 'This sample book is no longer available. Refresh to see the latest status.' : 'The demo request could not be saved. Please check the details and try again.')
      return
    }
    setMessage('')
    setStatus('Demo request sent. The sample owner can approve or decline it in the demo dashboard.')
    router.refresh()
  }

  return (
    <form className="demo-action-form" onSubmit={submitRequest} data-demo-ready={ready}>
      <label htmlFor="demo-reader">Try as a sample reader</label>
      <select id="demo-reader" value={requesterId} onChange={(event) => setRequesterId(event.target.value)} required>
        {readers.map((profile) => <option key={profile.id} value={profile.id}>{profile.full_name} · {profile.city}</option>)}
      </select>
      <label htmlFor="demo-duration">Borrowing period</label>
      <select id="demo-duration" value={duration} onChange={(event) => setDuration(event.target.value)}>
        <option value="7">1 week</option>
        <option value="14">2 weeks</option>
        <option value="21">3 weeks</option>
        <option value="30">1 month</option>
      </select>
      <label htmlFor="demo-message">Note to the owner</label>
      <textarea id="demo-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1200} rows={3} placeholder="What would you like to read it for?" required />
      <button className="button button-primary" type="submit" disabled={!ready || busy || !requesterId}>{busy ? 'Sending request…' : 'Send demo request'}</button>
      <p className="demo-action-note" aria-live="polite">{status || 'This action writes only to the isolated demo dataset.'}</p>
    </form>
  )
}

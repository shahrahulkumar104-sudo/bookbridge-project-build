'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

function useDemoClientReady() {
  const [ready, setReady] = useState(false)
  useEffect(() => { setReady(true) }, [])
  return ready
}

export function DemoRequestActions({ requestId }: { requestId: string }) {
  const router = useRouter()
  const ready = useDemoClientReady()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  async function resolve(action: 'approve' | 'reject') {
    const supabase = createClient()
    if (!supabase) { setStatus('Demo database is unavailable.'); return }
    setBusy(true)
    setStatus('')
    const { error } = await supabase.rpc('demo_resolve_request', { p_request_id: requestId, p_action: action })
    setBusy(false)
    if (error) { setStatus('That sample request has already changed. Refresh the dashboard.'); return }
    setStatus(action === 'approve' ? 'Approved; the sample lending is now active.' : 'Declined; the sample listing is available again.')
    router.refresh()
  }

  return <div className="demo-row-actions" data-demo-ready={ready}><button className="button button-primary button-small" type="button" disabled={!ready || busy} onClick={() => resolve('approve')}>Approve sample</button><button className="button button-outline button-small" type="button" disabled={!ready || busy} onClick={() => resolve('reject')}>Decline</button><span className="demo-inline-status" aria-live="polite">{status}</span></div>
}

export function DemoReturnAction({ transactionId }: { transactionId: string }) {
  const router = useRouter()
  const ready = useDemoClientReady()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')

  async function confirmReturn() {
    const supabase = createClient()
    if (!supabase) { setStatus('Demo database is unavailable.'); return }
    setBusy(true)
    setStatus('')
    const { error } = await supabase.rpc('demo_confirm_return', { p_transaction_id: transactionId, p_relist: true })
    setBusy(false)
    if (error) { setStatus('That sample lending has already changed. Refresh the dashboard.'); return }
    setStatus('Return confirmed; the sample book is available again.')
    router.refresh()
  }

  return <div className="demo-row-actions" data-demo-ready={ready}><button className="button button-outline button-small" type="button" disabled={!ready || busy} onClick={confirmReturn}>{busy ? 'Updating…' : 'Confirm sample return'}</button><span className="demo-inline-status" aria-live="polite">{status}</span></div>
}

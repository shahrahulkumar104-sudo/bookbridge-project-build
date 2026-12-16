'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function ReturnConfirmation({transactionId,status,isOwner}:{transactionId:string;status:string;isOwner:boolean}) {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [relist,setRelist]=useState(false)
  const router=useRouter()
  async function confirm() {
    setBusy(true);setError('')
    const response=await fetch(`/api/lending/${transactionId}/return`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({relist})})
    const result=await response.json().catch(()=>({}))
    if(!response.ok){setError(result.error||'Could not confirm the return.');setBusy(false);return}
    router.refresh();setBusy(false)
  }
  if(status==='completed')return <span>Return completed</span>
  return <div style={{display:'flex',flexDirection:'column',gap:8,alignItems:'flex-start',marginTop:12}}>
    <span>{status==='return_pending'?'Waiting for the other reader to confirm.':'Confirm when the book has been returned.'}</span>
    {isOwner&&<label style={{display:'flex',gap:8,alignItems:'center'}}><input type="checkbox" checked={relist} onChange={event=>setRelist(event.target.checked)}/> Make this book available again after both confirmations</label>}
    <button type="button" className="button button-outline button-small" onClick={confirm} disabled={busy}>{busy?'Saving…':'Confirm return'}</button>
    {error&&<span role="alert">{error}</span>}
  </div>
}

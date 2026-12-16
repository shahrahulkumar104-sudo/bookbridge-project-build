'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function BookAvailability({bookId,status}:{bookId:string;status:string}) {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const router=useRouter()
  async function change(next:string) {
    setBusy(true);setError('')
    const response=await fetch(`/api/books/${bookId}/availability`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:next})})
    const result=await response.json().catch(()=>({}))
    if(!response.ok){setError(result.error||'Could not update availability.');setBusy(false);return}
    router.refresh();setBusy(false)
  }
  return <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginTop:10}}><label htmlFor={`availability-${bookId}`} className="sr-only">Book availability</label><select id={`availability-${bookId}`} className="form-control" defaultValue={status==='lent_out'?'lent_out':status} disabled={busy||status==='lent_out'} onChange={event=>change(event.target.value)}><option value="available">Available</option><option value="unavailable">Unavailable</option><option value="removed">Remove listing</option>{status==='lent_out'&&<option value="lent_out">Lent out</option>}</select>{error&&<span role="alert">{error}</span>}</div>
}

'use client'

import { FormEvent,useState } from 'react'
import { useRouter } from 'next/navigation'

export function RequestBookForm({ bookId }: { bookId:string }) {
  const [error,setError]=useState('')
  const [success,setSuccess]=useState(false)
  const [busy,setBusy]=useState(false)
  const router=useRouter()
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    const form=new FormData(event.currentTarget)
    const response=await fetch('/api/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bookId,message:form.get('message'),durationDays:Number(form.get('durationDays')),expectedReturnDate:form.get('expectedReturnDate'),agreement:form.get('agreement')==='on'})})
    const result=await response.json().catch(()=>({}))
    if(!response.ok){setError(result.error||'Your request could not be submitted.');setBusy(false);return}
    setSuccess(true);setBusy(false);router.refresh()
  }
  if(success) return <div className="config-callout" role="status"><div><strong>Request sent to the owner</strong><p>You&apos;ll find updates in My requests. Contact information stays private until the owner approves.</p></div></div>
  return <form className="auth-card" onSubmit={submit} style={{ marginTop:20 }}>
    <h3 style={{ marginTop:0 }}>Request to borrow</h3>
    {error&&<p role="alert" style={{color:'#8b392e'}}>{error}</p>}
    <label htmlFor="message">A note to the owner</label><textarea id="message" name="message" rows={3} maxLength={1200} placeholder="Tell the owner a little about why you’d like to borrow this book."/>
    <label htmlFor="durationDays">Borrowing period (days) *</label><input id="durationDays" name="durationDays" type="number" min="1" max="365" required defaultValue="14"/>
    <label htmlFor="expectedReturnDate">Expected return date *</label><input id="expectedReturnDate" name="expectedReturnDate" type="date" min={new Date(Date.now()+86400000).toISOString().slice(0,10)} required/>
    <label style={{ display:'flex',alignItems:'flex-start',gap:9,fontWeight:500 }}><input name="agreement" type="checkbox" required style={{ width:16,minHeight:16,marginTop:3 }}/> I agree to return the book in good condition within the agreed lending period.</label>
    <button className="button button-primary" type="submit" disabled={busy}>{busy?'Sending request…':'Send request'}</button>
  </form>
}

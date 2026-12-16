'use client'

import { FormEvent,useState } from 'react'

export function ReportBookForm({bookId}:{bookId:string}) {
  const [open,setOpen]=useState(false)
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setMessage('')
    const formElement=event.currentTarget
    const form=new FormData(formElement)
    const response=await fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bookId,reason:form.get('reason'),details:form.get('details')})})
    const result=await response.json().catch(()=>({}))
    setMessage(response.ok?'Thank you. Your report was sent to the moderation team.':result.error||'The report could not be sent.')
    if(response.ok){setOpen(false);formElement.reset()}
    setBusy(false)
  }
  return <div style={{marginTop:28}}><button type="button" className="text-link" onClick={()=>setOpen(!open)}>{open?'Close report form':'Report this listing'}</button>{message&&<p role="status">{message}</p>}{open&&<form className="auth-card" onSubmit={submit} style={{marginTop:12}}><label htmlFor="reportReason">Reason *</label><select id="reportReason" name="reason" required><option value="incorrect_listing">Incorrect listing</option><option value="inappropriate_content">Inappropriate content</option><option value="misleading_description">Misleading description</option><option value="suspicious_activity">Suspicious activity</option><option value="other">Other</option></select><label htmlFor="reportDetails">Details *</label><textarea id="reportDetails" name="details" minLength={5} maxLength={1500} required rows={4}/><button type="submit" className="button button-outline" disabled={busy}>{busy?'Sending…':'Submit report'}</button></form>}</div>
}

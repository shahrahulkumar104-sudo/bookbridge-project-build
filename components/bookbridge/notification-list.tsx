'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Notice={id:string;title:string;message:string;is_read:boolean;related_book_id:string|null;type:string}
export function NotificationList({items}:{items:Notice[]}) {
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const router=useRouter()
  async function markRead(id?:string) {
    setBusy(true);setError('')
    const response=await fetch(id?`/api/notifications/${id}`:'/api/notifications/read-all',{method:id?'PATCH':'POST'})
    const result=await response.json().catch(()=>({}))
    if(!response.ok){setError(result.error||'Could not update notifications.');setBusy(false);return}
    router.refresh();setBusy(false)
  }
  return <div>{items.some(item=>!item.is_read)&&<button className="button button-outline button-small" disabled={busy} onClick={()=>markRead()}>Mark all as read</button>}{error&&<p role="alert">{error}</p>}{items.map(item=><article key={item.id} style={{padding:14,textAlign:'left',borderBottom:'1px solid var(--border)',opacity:item.is_read?0.72:1}}><strong>{item.title}</strong><p>{item.message}</p><div style={{display:'flex',gap:12,alignItems:'center'}}>{item.related_book_id&&<Link className="text-link" href={`/books/${item.related_book_id}`}>View book</Link>}{item.type==='request_received'&&<Link className="text-link" href="/dashboard/incoming-requests">Review request</Link>}{item.type!=='request_received'&&<Link className="text-link" href="/dashboard/my-requests">My requests</Link>}{!item.is_read&&<button className="text-link" disabled={busy} onClick={()=>markRead(item.id)}>Mark as read</button>}</div></article>)}</div>
}

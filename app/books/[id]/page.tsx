import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, BookOpen, MapPin, ShieldCheck } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { RequestBookForm } from '@/components/bookbridge/request-book-form'
import { ReportBookForm } from '@/components/bookbridge/report-book-form'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Book details' }
export default async function BookDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound()
  if (!hasSupabaseConfig()) return <main><section className="page-hero"><Link className="text-link" href="/explore"><ArrowLeft size={15}/> Back to explore</Link><h1>Book details</h1><p>Book listings will appear when the community library is connected.</p></section><section className="page-content"><ConfigNotice/><div className="empty-card"><div className="empty-icon"><BookOpen size={21}/></div><h3>This listing isn&apos;t available yet</h3><p>BookBridge doesn&apos;t have a live catalog connection, so it can&apos;t look up this listing.</p><Link className="button button-outline button-small" href="/explore">Explore books</Link></div></section></main>
  const supabase = await createClient()
  if (!supabase) notFound()
  const { data: book, error } = await supabase.from('books').select('id,title,author,description,isbn,category,publisher,edition,publication_year,language,condition,sharing_type,additional_notes,cover_image_url,availability_status,lending_duration_days,city,state,country,created_at,owner_id').eq('id', id).eq('is_active', true).neq('availability_status', 'removed').maybeSingle()
  if (error || !book) notFound()
  const { data: { user } } = await supabase.auth.getUser()
  let profileComplete = false
  let activeRequest: string | null = null
  if (user) {
    const [{ data: profile }, { data: existing }] = await Promise.all([
      supabase.from('profiles').select('is_profile_complete').eq('id', user.id).maybeSingle(),
      supabase.from('borrow_requests').select('status').eq('book_id', id).eq('requester_id', user.id).in('status', ['pending','approved']).maybeSingle(),
    ])
    profileComplete = Boolean(profile?.is_profile_complete)
    activeRequest = existing?.status || null
  }
  const { data: owner } = await supabase.from('owner_public_profiles').select('full_name,city,country').eq('id', book.owner_id).maybeSingle()
  const isOwner = user?.id === book.owner_id
  return <main><section className="page-content" style={{ paddingTop:44 }}><Link className="text-link" href="/explore"><ArrowLeft size={15}/> Back to explore</Link><div className="book-detail-grid"><div className="book-cover book-detail-cover">{book.cover_image_url ? <img src={book.cover_image_url} alt={`Cover of ${book.title}`} style={{ width:'100%',height:'100%',objectFit:'cover' }}/> : <BookOpen size={52}/>}</div><div><span className="eyebrow"><span className="eyebrow-dot"/>{book.category}</span><h1 className="detail-title">{book.title}</h1><p className="detail-author">by {book.author}</p><div className="why-strip"><span>{book.sharing_type || 'Borrow'}</span><span>{book.condition}</span><span>{book.language || 'Language not listed'}</span><span>{book.availability_status.replaceAll('_',' ')}</span></div><p className="detail-description">{book.description || 'The owner has not added a description yet.'}</p>{book.additional_notes&&<p className="detail-notes"><strong>Additional notes:</strong> {book.additional_notes}</p>}<dl className="book-facts">{book.isbn&&<div><dt>ISBN</dt><dd>{book.isbn}</dd></div>}{book.edition&&<div><dt>Edition</dt><dd>{book.edition}</dd></div>}{book.publisher&&<div><dt>Publisher</dt><dd>{book.publisher}</dd></div>}{book.publication_year&&<div><dt>Published</dt><dd>{book.publication_year}</dd></div>}</dl><p><MapPin size={16} style={{verticalAlign:'middle'}}/> {[book.city,book.state,book.country].filter(Boolean).join(', ') || 'Location not listed'}</p><p><ShieldCheck size={16} style={{verticalAlign:'middle',color:'#174b45'}}/> Contact details are only shared after an approved request.</p>
  {isOwner ? <div className="config-callout"><div><strong>Your book</strong><p>You can manage your listing from your dashboard.</p><Link className="text-link" href="/dashboard/books">Manage my books</Link></div></div> : activeRequest === 'pending' ? <div className="config-callout"><div><strong>Request pending</strong><p>Your request is with the owner. You&apos;ll see updates in your dashboard.</p></div></div> : activeRequest === 'approved' ? <div className="config-callout"><div><strong>Request approved</strong><p>Open My requests to contact the owner and coordinate the exchange.</p><Link className="text-link" href="/dashboard/my-requests">View my requests</Link></div></div> : book.availability_status !== 'available' ? <div className="config-callout"><div><strong>This book is not available</strong><p>Check back later or explore other books.</p></div></div> : !user ? <div className="config-callout"><div><strong>Request to borrow</strong><p>Sign in to request this book. Contact details remain private until the owner approves.</p><Link className="button button-primary button-small" style={{marginTop:10}} href={`/login?next=${encodeURIComponent(`/books/${id}`)}`}>Sign in to request</Link></div></div> : !profileComplete ? <div className="config-callout"><div><strong>Complete your profile to request</strong><p>A mobile number and WhatsApp contact are required before lending.</p><Link className="button button-primary button-small" style={{marginTop:10}} href={`/complete-profile?next=${encodeURIComponent(`/books/${id}`)}`}>Complete profile</Link></div></div> : <RequestBookForm bookId={id}/>}
  <p className="owner-attribution">Shared by {owner?.full_name || 'A community member'}{owner?.city ? ` from ${owner.city}` : ''}{book.lending_duration_days ? ` · Usually lent for ${book.lending_duration_days} days` : ''}</p>{user&&!isOwner&&<ReportBookForm bookId={book.id}/>}</div></div></section></main>
}

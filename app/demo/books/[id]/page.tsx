import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ArrowRight, MapPin, ShieldCheck } from 'lucide-react'
import { DemoBookCover } from '@/components/bookbridge/demo-book-cover'
import { DemoRequestForm } from '@/components/bookbridge/demo-request-form'
import { createClient } from '@/lib/supabase/server'
import { getDemoBookDetail } from '@/lib/demo-data'

export const metadata: Metadata = { title: 'Sample book details' }

export default async function DemoBookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const result = await getDemoBookDetail(id)
  if (!result) notFound()
  const { book, owner, approvedContact } = result
  const supabase = await createClient()
  const { data: profiles } = supabase
    ? await supabase.from('demo_profiles').select('id,full_name,city,state,country,bio,is_profile_complete').eq('is_demo', true).order('full_name')
    : { data: [] }

  return (
    <main>
      <section className="page-hero demo-detail-top">
        <Link className="text-link" href="/demo"><ArrowLeft size={15} /> Back to demo shelf</Link>
        <span className="eyebrow demo-detail-eyebrow"><span className="eyebrow-dot" />Fictional demo listing</span>
      </section>
      <section className="page-content demo-detail-content">
        <div className="demo-detail-grid">
          <div>
            <DemoBookCover title={book.title} author={book.author} category={book.category} style={book.cover_style} large />
            <div className="demo-cover-caption">Illustrative demo cover · not an ISBN or published edition</div>
          </div>
          <div className="demo-detail-copy">
            <span className={`availability-label demo-status-${book.availability_status}`}>{book.availability_status.replaceAll('_', ' ')}</span>
            <h1 className="detail-title">{book.title}</h1>
            <p className="detail-author">by {book.author}</p>
            <p className="detail-description">{book.description}</p>
            <dl className="book-facts demo-book-facts">
              <div><dt>Subject</dt><dd>{book.category}</dd></div>
              <div><dt>Condition</dt><dd>{book.condition}</dd></div>
              <div><dt>Sample ID</dt><dd>{book.isbn}</dd></div>
              <div><dt>Location</dt><dd><MapPin size={14} aria-hidden="true" /> {[book.city, book.state].join(', ')}</dd></div>
            </dl>
            {owner && <div className="demo-owner-card"><div className="demo-avatar" aria-hidden="true">{owner.full_name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><div><span className="demo-note-label">Sample reader</span><strong>{owner.full_name}</strong><p>{owner.city}, {owner.state}</p></div></div>}

            {approvedContact && <div className="demo-contact-reveal"><ShieldCheck size={18} /><div><strong>Contact shown after sample approval</strong><p>{approvedContact.owner_name} · <a href={`https://wa.me/${approvedContact.whatsapp_number.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp {approvedContact.whatsapp_number}</a></p></div></div>}

            <div className="demo-detail-action">
              {book.availability_status === 'available' && owner && profiles?.length ? <DemoRequestForm bookId={book.id} ownerId={owner.id} profiles={profiles} /> : <div className="demo-unavailable-note"><strong>This sample book isn&apos;t available to request right now.</strong><p>Try another book, or review the sample request lifecycle on the dashboard.</p><Link className="text-link" href="/demo/dashboard">Open demo dashboard <ArrowRight size={14} /></Link></div>}
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, BookOpen, HeartHandshake, ShieldCheck, Leaf } from 'lucide-react'

const pages = {
  'how-it-works': { title:'A book finds its next reader.', intro:'BookBridge keeps the lending process simple, respectful, and community-led.', sections:[['Find a book','Explore the public library by title, author, category, and location. Listings show general location only; private contact details are never public.'],['Ask to borrow','Sign in, complete your profile, and send the owner a short note with your preferred borrowing period and return date.'],['Make the exchange','The owner reviews the request. If approved, both readers can coordinate directly on WhatsApp and the lending history stays in their accounts.']] },
  about: { title:'A shared shelf is a stronger shelf.', intro:'BookBridge is built around a simple idea: great books should be easier to find, not sit unread.', sections:[['A community library','People already lend books to friends, classmates, and neighbors. BookBridge makes it easier to discover those generous offers while giving owners control over their own listings.'],['Reading with less waste','Borrowing can make knowledge more accessible and help books find another life after their first reader.'],['Built on trust','Contact information is private by default. A reader can see a lending partner’s WhatsApp number only after the owner approves the specific request.']] },
  contact: { title:'Questions, ideas, or a book to share?', intro:'BookBridge is a community project. Browse the library, learn how lending works, or sign in to share feedback with a book owner after a request is approved.', sections:[['For a book exchange','Use the contact option on an approved request to coordinate pickup and return details directly with the other reader.'],['For account help','Account features are being prepared for the connected library service. No support email or external contact channel has been configured in this build.']] },
  privacy: { title:'Privacy, by default.', intro:'BookBridge is designed to expose only the information needed to discover books and coordinate approved exchanges.', sections:[['Public listings','Active book listings show the book, its general location, and the owner’s public display name where provided. Email, mobile number, and WhatsApp number are not part of public book results.'],['Contact sharing','The app is designed to reveal a WhatsApp contact only to the borrower and owner for their approved request. Never share someone’s contact information outside that exchange.'],['Account data','Profile, request, and lending information belongs to the signed-in account. The database migration enables row-level security; the data service has not been connected in this build.']] },
  terms: { title:'A few good lending habits.', intro:'BookBridge helps readers meet; it does not take ownership of books or arrange exchanges on your behalf.', sections:[['Borrow thoughtfully','Return every book in the agreed condition and within the agreed lending period. Communicate promptly if plans change.'],['Share responsibly','List books you own or have permission to lend. Keep descriptions accurate and report listings that appear misleading or unsafe.'],['Meet safely','Choose a public, convenient exchange location and use your own judgment when arranging a handoff. BookBridge does not verify users or guarantee an exchange.']] },
} as const

export async function generateMetadata({ params }: { params: Promise<{ slug:string }> }): Promise<Metadata> {
  const {slug}=await params
  const page=pages[slug as keyof typeof pages]
  return { title: page?.title || 'Page not found' }
}
export default async function PublicInfoPage({ params }: { params: Promise<{ slug:string }> }) {
  const {slug}=await params
  const page=pages[slug as keyof typeof pages]
  if (!page) notFound()
  const icons=[<BookOpen key="book" size={19}/>,<HeartHandshake key="heart" size={19}/>,<ShieldCheck key="shield" size={19}/>]
  return <main><section className="page-hero"><span className="eyebrow"><span className="eyebrow-dot"/>BookBridge</span><h1>{page.title}</h1><p>{page.intro}</p></section><section className="page-content"><div className="steps-grid" style={{ gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))' }}>{page.sections.map(([title,body],i)=><article className="step" key={title}><span className="section-kicker">{icons[i] || <Leaf size={19}/>}</span><h3>{title}</h3><p>{body}</p></article>)}</div><div className="cta-band" style={{ marginTop:56 }}><div><h2>Ready to see what&apos;s on the shelf?</h2><p>Browse public listings without creating an account.</p></div><Link className="button" href="/explore">Explore books <ArrowRight size={16}/></Link></div></section></main>
}

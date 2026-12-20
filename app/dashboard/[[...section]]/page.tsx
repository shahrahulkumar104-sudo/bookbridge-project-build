import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BookOpen, Bell, HandHeart, History, Settings, UserRound, Inbox, Plus } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { AddBookForm } from '@/components/bookbridge/add-book-form'
import { RequestActions } from '@/components/bookbridge/request-actions'
import { ReturnConfirmation } from '@/components/bookbridge/return-confirmation'
import { BookAvailability } from '@/components/bookbridge/book-availability'
import { SignOutButton } from '@/components/bookbridge/sign-out-button'
import { NotificationList } from '@/components/bookbridge/notification-list'

const navigation = [
  ['/dashboard','Overview'], ['/dashboard/books','My books'], ['/dashboard/incoming-requests','Incoming requests'], ['/dashboard/my-requests','My requests'], ['/dashboard/lending-history','Lending history'], ['/dashboard/notifications','Notifications'], ['/dashboard/profile','Profile'], ['/dashboard/settings','Settings'],
]
const labels: Record<string,string> = { '':'Your reading community', books:'My books', 'books/add':'Share a book', 'incoming-requests':'Incoming requests', 'my-requests':'My requests', 'lending-history':'Lending history', notifications:'Notifications', profile:'Your profile', settings:'Account settings' }

export default async function DashboardPage({ params, searchParams }: { params: Promise<{ section?: string[] }>; searchParams: Promise<{ id?: string }> }) {
  const [{ section = [] }, query] = await Promise.all([params, searchParams])
  const key = section.join('/')
  const configured = hasSupabaseConfig()
  if (configured) {
    const supabase = await createClient()
    if (supabase) {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) redirect(`/login?next=${encodeURIComponent(`/dashboard/${key}`)}`)
      if (key !== 'profile' && key !== 'settings') {
        const { data: profile } = await supabase.from('profiles').select('is_profile_complete').eq('id', user.id).maybeSingle()
        if (!profile?.is_profile_complete) redirect(`/complete-profile?next=${encodeURIComponent(`/dashboard/${key}`)}`)
      }
      if (key === 'books/add') return <DashboardFrame active={key}><h1>Share a book</h1><p>Add a book you&apos;re happy to lend to someone nearby.</p><AddBookForm /></DashboardFrame>
      if (key === 'books/edit') {
        const id = query.id
        if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) redirect('/dashboard/books')
        const { data: book } = await supabase.from('books').select('id,title,author,category,description,condition,sharing_type,availability_status,additional_notes,language,isbn,publisher,edition,publication_year,lending_duration_days,cover_image_url').eq('id', id).eq('owner_id', user.id).maybeSingle()
        if (!book) redirect('/dashboard/books')
        return <DashboardFrame active="books"><h1>Edit book details</h1><p>Update the public listing. Your contact details remain private.</p><AddBookForm book={book} /></DashboardFrame>
      }
      const title = labels[key]
      if (title === undefined) redirect('/dashboard')
      if (key === '') {
        const [{ count: bookCount }, { count: incomingCount }, { count: outgoingCount }] = await Promise.all([
          supabase.from('books').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).eq('is_active', true),
          supabase.from('borrow_requests').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).eq('status', 'pending'),
          supabase.from('borrow_requests').select('id', { count: 'exact', head: true }).eq('requester_id', user.id),
        ])
        return <DashboardFrame active={key}><h1>Good to see you.</h1><p>Your books and lending activity, all in one place.</p><div className="dashboard-grid"><Stat icon={<BookOpen size={18}/>} label="My books" value={bookCount ?? 0}/><Stat icon={<Inbox size={18}/>} label="Incoming requests" value={incomingCount ?? 0}/><Stat icon={<HandHeart size={18}/>} label="My requests" value={outgoingCount ?? 0}/></div><div className="cta-band"><div><h2>Give a good book another chapter.</h2><p>List a title from your shelf for someone else to enjoy.</p></div><Link className="button" href="/dashboard/books/add">Add a book <Plus size={16}/></Link></div></DashboardFrame>
      }
      if (key === 'books') {
        const { data: books } = await supabase.from('books').select('id,title,author,category,condition,sharing_type,additional_notes,cover_image_url,availability_status,created_at').eq('owner_id', user.id).order('created_at', { ascending: false }).limit(50)
        return <DashboardFrame active={key}><h1>My books</h1><p>Keep your shared shelf current.</p><div className="dashboard-main"><Link className="button button-primary button-small" href="/dashboard/books/add"><Plus size={15}/> Add a book</Link>{books?.length ? <div className="book-grid" style={{ marginTop: 20 }}>{books.map((book) => <article className="book-card" key={book.id}><div className="book-cover">{book.cover_image_url ? <img src={book.cover_image_url} alt={`Cover of ${book.title}`} style={{ width:'100%',height:'100%',objectFit:'cover' }}/> : <BookOpen size={34}/>}</div><div className="book-info"><div className="book-card-badges"><span className="book-sharing-badge">{book.sharing_type || 'Borrow'}</span><span className="availability-label">{book.availability_status.replaceAll('_',' ')}</span></div><h3>{book.title}</h3><p>by {book.author}</p><div className="book-meta"><span>{book.category}</span><span>{book.condition}</span></div>{book.additional_notes && <p style={{ marginTop: 8, fontSize: 12 }}>{book.additional_notes}</p>}<div style={{ display:'flex', gap:12, flexWrap:'wrap', marginTop:10 }}><Link className="text-link" href={`/dashboard/books/${book.id}`}>Book dashboard</Link><Link className="text-link" href={`/books/${book.id}`}>Public listing</Link><Link className="text-link" href={`/dashboard/books/edit?id=${encodeURIComponent(book.id)}`}>Edit details</Link></div><BookAvailability bookId={book.id} status={book.availability_status}/></div></article>)}</div> : <div className="empty-card" style={{ marginTop: 20 }}><div className="empty-icon"><BookOpen size={21}/></div><h3>Your shelf is waiting</h3><p>List your first book and help someone find their next favorite.</p><Link className="button button-primary button-small" href="/dashboard/books/add">Share a book</Link></div>}</div></DashboardFrame>
      }
      if (key === 'incoming-requests' || key === 'my-requests') {
        const column = key === 'incoming-requests' ? 'owner_id' : 'requester_id'
        const { data: requests } = await supabase.from('borrow_requests').select('id,status,message,requested_duration_days,expected_return_date,created_at,owner_id,requester_id,books(id,title,author)').eq(column, user.id).order('created_at', { ascending: false }).limit(50)
        return <DashboardFrame active={key}><h1>{title}</h1><p>Requests stay private to the borrower and book owner.</p>{requests?.length ? <div className="empty-card">{requests.map((item) => <div key={item.id} style={{ padding: 14, borderBottom: '1px solid #e1e4de', textAlign: 'left' }}><strong>{bookSummary(item.books)?.title || 'Book request'}</strong><p>{item.message || 'No message included'} · {item.requested_duration_days} days · Return by {item.expected_return_date}</p><span>{item.status}</span><RequestActions requestId={item.id} status={item.status} role={key === 'incoming-requests' ? 'owner' : 'borrower'}/></div>)}</div> : <div className="empty-card"><div className="empty-icon"><Inbox size={21}/></div><h3>No requests yet</h3><p>{key === 'incoming-requests' ? 'Requests for your listed books will appear here.' : 'When you request a book, you can follow its status here.'}</p></div>}</DashboardFrame>
      }
      if (key === 'notifications') {
        const { data: notifications } = await supabase.from('notifications').select('id,title,message,type,related_book_id,related_request_id,is_read,created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50)
        return <DashboardFrame active={key}><h1>Notifications</h1><p>Updates about your books and lending activity.</p>{notifications?.length ? <div className="empty-card"><NotificationList items={notifications}/></div> : <div className="empty-card"><div className="empty-icon"><Bell size={21}/></div><h3>You&apos;re all caught up</h3><p>New requests and lending updates will show here.</p></div>}</DashboardFrame>
      }
      if (key === 'lending-history') {
        const { data: transactions } = await supabase.from('lending_transactions').select('id,status,start_date,expected_return_date,actual_return_date,owner_id,borrower_id,books(title,author)').or(`owner_id.eq.${user.id},borrower_id.eq.${user.id}`).order('created_at',{ascending:false}).limit(50)
        return <DashboardFrame active={key}><h1>{title}</h1><p>Completed and active exchanges remain available in your history.</p>{transactions?.length ? <div className="empty-card">{transactions.map((transaction)=><div key={transaction.id} style={{padding:14,textAlign:'left',borderBottom:'1px solid #e1e4de'}}><strong>{bookSummary(transaction.books)?.title||'Lending record'}</strong><p>Status: {transaction.status} · Started {transaction.start_date} · Return by {transaction.expected_return_date}</p><ReturnConfirmation transactionId={transaction.id} status={transaction.status} isOwner={transaction.owner_id===user.id}/></div>)}</div> : <div className="empty-card"><div className="empty-icon"><History size={21}/></div><h3>No lending history yet</h3><p>Your book exchanges will appear here as they happen.</p></div>}</DashboardFrame>
      }
      if (key === 'profile') return <DashboardFrame active={key}><h1>{title}</h1><p>Profile editing is ready for the completed profile workflow.</p><Link className="button button-outline button-small" href="/complete-profile">Complete or update profile</Link></DashboardFrame>
      return <DashboardFrame active={key}><h1>{title}</h1><p>Manage your BookBridge account.</p><SignOutButton/></DashboardFrame>
    }
  }
  return <DashboardFrame active={key}><h1>{labels[key] || 'Dashboard'}</h1><p>Your personal lending workspace.</p><ConfigNotice/><div className="empty-card"><div className="empty-icon"><UserRound size={21}/></div><h3>Connect the library to continue</h3><p>Sign-in, personal listings, and lending history require your Supabase connection. No sample account or data is being used.</p><Link className="button button-outline button-small" href="/login">Open sign in</Link></div></DashboardFrame>
}

function DashboardFrame({ children, active }: { children: React.ReactNode; active: string }) {
  const icons = [<UserRound key="o" size={16}/>,<BookOpen key="b" size={16}/>,<Inbox key="i" size={16}/>,<HandHeart key="r" size={16}/>,<History key="h" size={16}/>,<Bell key="n" size={16}/>,<UserRound key="p" size={16}/>,<Settings key="s" size={16}/>]
  return <main className="dashboard-layout"><nav className="dashboard-sidebar" aria-label="Dashboard navigation">{navigation.map(([href,label],index)=><Link key={href} href={href} aria-current={active === (href === '/dashboard' ? '' : href.replace('/dashboard/','')) ? 'page' : undefined}>{icons[index]} {label}</Link>)}</nav><section className="dashboard-main">{children}</section></main>
}
function Stat({icon,label,value}:{icon:React.ReactNode;label:string;value:number}) { return <div className="stat-box"><span style={{ display:'flex', alignItems:'center', gap:8 }}>{icon}{label}</span><strong>{value}</strong></div> }
function bookSummary(value: unknown): { title:string; author:string } | null {
  const record = Array.isArray(value) ? value[0] : value
  return record && typeof record === 'object' && 'title' in record && 'author' in record
    ? { title:String(record.title), author:String(record.author) }
    : null
}

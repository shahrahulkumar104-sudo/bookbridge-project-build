import type { Metadata } from 'next'
import Link from 'next/link'
import { Search, BookOpen, MapPin, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { createClient, hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'

export const metadata: Metadata = { title: 'Explore books' }
type SearchParams = Promise<{ q?:string; category?:string; condition?:string; language?:string; city?:string; availability?:string; sort?:string; page?:string }>
const categories=['Engineering','Computer Science','Programming','Mathematics','Science','Literature','Fiction','Non-fiction','Competitive Exams','Business','Self-Development','History','Other']
const availability=['available','pending_request','lent_out','unavailable']

export default async function ExplorePage({searchParams}:{searchParams:SearchParams}) {
  const params=await searchParams
  const configured=hasSupabaseConfig()
  const pageNumber=Math.max(1,Math.min(100,Number.parseInt(params.page||'1',10)||1))
  const safeTerm=params.q?.slice(0,80).replace(/[^\p{L}\p{N}\s-]/gu,' ').replace(/\s+/g,' ').trim()
  let books:Array<Record<string,any>>=[]
  let owners=new Map<string,string>()
  let error=false
  let count=0
  if(configured) {
    const supabase=await createClient()
    if(supabase) {
      let query=supabase.from('books').select('id,title,author,category,condition,city,state,country,cover_image_url,availability_status,owner_id',{count:'exact'}).eq('is_active',true).neq('availability_status','removed')
      if(params.availability==='all') query=query.neq('availability_status','removed')
      else query=query.eq('availability_status',availability.includes(params.availability||'')?params.availability!:'available')
      if(safeTerm)query=query.or(`title.ilike.%${safeTerm}%,author.ilike.%${safeTerm}%,isbn.ilike.%${safeTerm}%,publisher.ilike.%${safeTerm}%,category.ilike.%${safeTerm}%`)
      if(params.category&&categories.includes(params.category))query=query.eq('category',params.category)
      if(params.condition&&['New','Like New','Very Good','Good','Acceptable'].includes(params.condition))query=query.eq('condition',params.condition)
      if(params.language)query=query.ilike('language',`%${params.language.slice(0,60)}%`)
      if(params.city)query=query.ilike('city',`%${params.city.slice(0,60)}%`)
      query=query.order(params.sort==='oldest'?'created_at':params.sort==='alphabetical'?'title':'created_at',{ascending:params.sort==='oldest'||params.sort==='alphabetical'})
      const result=await query.range((pageNumber-1)*12,pageNumber*12-1)
      if(result.error)error=true
      else {
        books=result.data??[];count=result.count??0
        const ownerIds=[...new Set(books.map((book)=>book.owner_id).filter(Boolean))]
        if(ownerIds.length) {
          const {data:publicOwners}=await supabase.from('owner_public_profiles').select('id,full_name').in('id',ownerIds)
          owners=new Map((publicOwners??[]).map((owner)=>[owner.id,owner.full_name]))
        }
      }
    }
  }
  const pageHref=(number:number)=>{
    const query=new URLSearchParams()
    for(const [key,value] of Object.entries(params))if(value&&key!=='page')query.set(key,value)
    query.set('page',String(number))
    return `/explore?${query.toString()}`
  }
  const pageCount=Math.ceil(count/12)
  return <main><section className="page-hero"><span className="eyebrow"><span className="eyebrow-dot"/>The community shelf</span><h1>Find a book to take you somewhere.</h1><p>Browse titles shared by readers in your community. Search is public; requesting a book requires an account.</p></section>
    <section className="page-content">{!configured&&<ConfigNotice/>}{error&&<div className="config-callout" role="alert"><div><strong>We couldn&apos;t load the library right now</strong><p>Try again in a little while. Your search filters are preserved.</p></div></div>}
      <form className="filters" action="/explore"><input name="q" defaultValue={params.q} placeholder="Search title, author, ISBN, topic" aria-label="Search books"/><select name="category" defaultValue={params.category??''} aria-label="Category"><option value="">All categories</option>{categories.map(name=><option key={name}>{name}</option>)}</select><select name="condition" defaultValue={params.condition??''} aria-label="Condition"><option value="">Any condition</option>{['New','Like New','Very Good','Good','Acceptable'].map(name=><option key={name}>{name}</option>)}</select><select name="availability" defaultValue={params.availability??'available'} aria-label="Availability"><option value="available">Available</option><option value="all">All active listings</option><option value="lent_out">Lent out</option><option value="unavailable">Unavailable</option><option value="pending_request">Pending request</option></select><input name="city" defaultValue={params.city} placeholder="City" aria-label="Filter by city"/><select name="sort" defaultValue={params.sort??'recent'} aria-label="Sort books"><option value="recent">Recently added</option><option value="alphabetical">Alphabetical</option><option value="oldest">Oldest added</option></select><button className="button button-primary" type="submit"><Search size={16}/> Search</button></form>
      {books.length?<><div className="book-grid">{books.map(book=><article className="book-card" key={book.id}><div className="book-cover">{book.cover_image_url?<img src={book.cover_image_url} alt={`Cover of ${book.title}`} style={{width:'100%',height:'100%',objectFit:'cover'}}/>:<BookOpen size={36}/>}</div><div className="book-info"><h3>{book.title}</h3><p>by {book.author}</p><p>Shared by {owners.get(book.owner_id)||'A community reader'}</p><div className="book-meta"><span>{book.category}</span><span>{book.condition}</span></div><p><MapPin size={13} style={{verticalAlign:'middle'}}/> {[book.city,book.state,book.country].filter(Boolean).join(', ')||'Location not listed'}</p><span className="availability-label">{String(book.availability_status).replaceAll('_',' ')}</span><Link className="text-link" href={`/books/${book.id}`}>View details <ArrowUpRight size={14}/></Link></div></article>)}</div><nav className="pagination" aria-label="Book results pages">{pageNumber>1&&<Link className="button button-outline button-small" href={pageHref(pageNumber-1)}><ChevronLeft size={15}/> Previous</Link>}<span>Page {pageNumber}{pageCount?` of ${pageCount}`:''}</span>{pageNumber<pageCount&&<Link className="button button-outline button-small" href={pageHref(pageNumber+1)}>Next <ChevronRight size={15}/></Link>}</nav></>:configured&&!error?<div className="empty-card"><div className="empty-icon"><BookOpen size={21}/></div><h3>{params.q||params.category?'No books match those filters':'No books have been shared yet'}</h3><p>{params.q||params.category?'Try another search or clear your filters.':'When readers list books for lending, they will appear here.'}</p>{(params.q||params.category||params.condition||params.city)&&<Link className="button button-outline button-small" href="/explore">Clear filters</Link>}</div>:null}
    </section></main>
}

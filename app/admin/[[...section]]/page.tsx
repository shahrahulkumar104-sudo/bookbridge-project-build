import Link from 'next/link'
import { notFound,redirect } from 'next/navigation'
import { createClient,hasSupabaseConfig } from '@/lib/supabase/server'
import { ConfigNotice } from '@/components/bookbridge/config-notice'
import { AdminActions } from '@/components/bookbridge/admin-actions'

const pages=['','users','books','reports']
export default async function AdminPage({params}:{params:Promise<{section?:string[]}>}) {
  const {section=[]}=await params
  const key=section.join('/')
  if(!pages.includes(key))notFound()
  if(!hasSupabaseConfig())return <main className="page-content"><h1>Administration</h1><ConfigNotice/><p>Admin tools are hidden until a database connection exists.</p></main>
  const supabase=await createClient()
  if(!supabase)notFound()
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)redirect('/login?next=%2Fadmin')
  const {data:role}=await supabase.from('user_roles').select('role').eq('user_id',user.id).maybeSingle()
  if(role?.role!=='admin')notFound()
  const title=key?key[0].toUpperCase()+key.slice(1):'Overview'
  const {data:rows,error}=key==='users'
    ? await supabase.from('profiles').select('id,full_name,city,country,is_profile_complete,is_suspended,created_at').order('created_at',{ascending:false}).limit(100)
    : key==='books'
      ? await supabase.from('books').select('id,title,author,availability_status,is_active,created_at').order('created_at',{ascending:false}).limit(100)
      : key==='reports'
        ? await supabase.from('reports').select('id,book_id,reporter_id,reason,details,status,created_at').order('created_at',{ascending:false}).limit(100)
        : {data:null,error:null}
  return <main className="dashboard-layout"><nav className="dashboard-sidebar" aria-label="Admin navigation">{[['/admin','Overview'],['/admin/users','Users'],['/admin/books','Books'],['/admin/reports','Reports']].map(([href,label])=><Link href={href} key={href}>{label}</Link>)}</nav><section className="dashboard-main"><span className="section-kicker">BookBridge moderation</span><h1>{title}</h1><p>Restricted staff workspace. User roles are managed outside public profile settings.</p>{error&&<div role="alert" className="config-callout"><div><strong>Could not load this section</strong><p>Check the database connection and permissions.</p></div></div>}{key===''?<div className="dashboard-grid"><Link className="stat-box" href="/admin/users"><span>Review registered users</span><strong>Users <span aria-hidden="true">→</span></strong></Link><Link className="stat-box" href="/admin/books"><span>Review listings and availability</span><strong>Books <span aria-hidden="true">→</span></strong></Link><Link className="stat-box" href="/admin/reports"><span>Review community reports</span><strong>Reports <span aria-hidden="true">→</span></strong></Link></div>:rows?.length?<div className="empty-card">{rows.map((row:any)=><article key={row.id} style={{padding:14,textAlign:'left',borderBottom:'1px solid var(--border)'}}><strong>{row.full_name||row.title||row.reason}</strong><p>{row.details||[row.author,row.city,row.country,row.availability_status,row.status].filter(Boolean).join(' · ')}</p><small>{row.created_at}</small>{key==='users'&&row.id!==user.id&&<AdminActions kind="user" id={row.id} suspended={row.is_suspended}/>}{key==='books'&&<AdminActions kind="book" id={row.id} active={row.is_active}/>}{key==='reports'&&<AdminActions kind="report" id={row.id} status={row.status}/>}</article>)}</div>:<div className="empty-card"><h3>No {key} to review</h3><p>New records will appear here once they exist.</p></div>}</section></main>
}

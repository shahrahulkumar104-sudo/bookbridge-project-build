import { createClient } from '@/lib/supabase/server'

export const demoCategories = [
  'Computer Science',
  'Programming',
  'Artificial Intelligence',
  'Data Structures & Algorithms',
  'Engineering',
  'Mathematics',
  'Science',
  'Literature',
  'Fiction',
  'Self-Development',
  'History',
  'Business',
  'Competitive Examinations',
] as const

export type DemoBook = {
  id: string
  owner_id: string
  title: string
  author: string
  category: string
  description: string
  isbn: string
  condition: string
  availability_status: string
  city: string
  state: string
  country: string
  cover_style: string
  created_at: string
}

export type DemoProfile = {
  id: string
  full_name: string
  city: string
  state: string
  country: string
  bio: string
  is_profile_complete: boolean
}

const bookColumns = 'id,owner_id,title,author,category,description,isbn,condition,availability_status,city,state,country,cover_style,created_at'
const cleanFilter = (value: string, maxLength = 80) => value.slice(0, maxLength).replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim()

export async function listDemoBooks(options: {
  search?: string
  category?: string
  condition?: string
  availability?: string
  city?: string
  sort?: string
  page?: number
  pageSize?: number
} = {}) {
  const supabase = await createClient()
  if (!supabase) return { books: [] as DemoBook[], owners: new Map<string, string>(), count: 0, error: true }

  const page = Math.max(1, Math.min(100, options.page ?? 1))
  const pageSize = Math.max(1, Math.min(48, options.pageSize ?? 12))
  let query = supabase.from('demo_books').select(bookColumns, { count: 'exact' }).eq('is_demo', true)

  if (options.availability && options.availability !== 'all') {
    query = query.eq('availability_status', options.availability)
  }
  if (options.category && demoCategories.includes(options.category as (typeof demoCategories)[number])) {
    query = query.eq('category', options.category)
  }
  if (options.condition && ['New', 'Like New', 'Very Good', 'Good', 'Acceptable'].includes(options.condition)) {
    query = query.eq('condition', options.condition)
  }
  const search = options.search ? cleanFilter(options.search) : ''
  if (search) {
    query = query.or(`title.ilike.%${search}%,author.ilike.%${search}%,category.ilike.%${search}%,description.ilike.%${search}%,isbn.ilike.%${search}%`)
  }
  const city = options.city ? cleanFilter(options.city, 60) : ''
  if (city) query = query.ilike('city', `%${city}%`)

  if (options.sort === 'oldest') query = query.order('created_at', { ascending: true })
  else if (options.sort === 'alphabetical') query = query.order('title', { ascending: true })
  else query = query.order('created_at', { ascending: false })

  const result = await query.range((page - 1) * pageSize, page * pageSize - 1)
  if (result.error) return { books: [] as DemoBook[], owners: new Map<string, string>(), count: 0, error: true }
  const books = (result.data ?? []) as DemoBook[]
  const ownerIds = [...new Set(books.map((book) => book.owner_id))]
  const { data: owners, error: ownerError } = ownerIds.length
    ? await supabase.from('demo_profiles').select('id,full_name').in('id', ownerIds)
    : { data: [], error: null }

  return {
    books,
    owners: new Map((owners ?? []).map((owner) => [owner.id, owner.full_name])),
    count: result.count ?? 0,
    error: Boolean(ownerError),
  }
}

export async function getDemoBookDetail(id: string) {
  const supabase = await createClient()
  if (!supabase || !/^demo-book-\d{3}$/.test(id)) return null
  const { data: book, error } = await supabase.from('demo_books').select(bookColumns).eq('id', id).eq('is_demo', true).maybeSingle()
  if (error || !book) return null

  const [ownerResult, requestResult] = await Promise.all([
    supabase.from('demo_profiles').select('id,full_name,city,state,country,bio,is_profile_complete').eq('id', book.owner_id).eq('is_demo', true).maybeSingle(),
    supabase.from('demo_requests').select('id,status').eq('book_id', id).eq('status', 'approved').eq('is_demo', true).limit(1).maybeSingle(),
  ])
  let approvedContact: { owner_name: string; whatsapp_number: string; book_title: string } | null = null
  if (requestResult.data) {
    const { data } = await supabase.rpc('demo_get_approved_contact', { p_request_id: requestResult.data.id })
    approvedContact = Array.isArray(data) ? (data[0] ?? null) : null
  }

  return {
    book: book as DemoBook,
    owner: ownerResult.data as DemoProfile | null,
    approvedContact,
    error: Boolean(ownerResult.error || requestResult.error),
  }
}

export async function getDemoDashboardData() {
  const supabase = await createClient()
  const empty = { books: [], profiles: [], requests: [], transactions: [], notifications: [], reviews: [], error: true }
  if (!supabase) return empty

  const [books, profiles, requests, transactions, notifications, reviews] = await Promise.all([
    supabase.from('demo_books').select('id,title,availability_status').eq('is_demo', true).order('created_at', { ascending: false }),
    supabase.from('demo_profiles').select('id,full_name,city,state').eq('is_demo', true).order('full_name'),
    supabase.from('demo_requests').select('id,book_id,requester_id,owner_id,message,requested_duration_days,expected_return_date,status,created_at').eq('is_demo', true).order('created_at', { ascending: false }),
    supabase.from('demo_transactions').select('id,request_id,book_id,owner_id,borrower_id,start_date,expected_return_date,actual_return_date,status').eq('is_demo', true).order('created_at', { ascending: false }),
    supabase.from('demo_notifications').select('id,user_id,title,message,type,related_book_id,related_request_id,is_read,created_at').eq('is_demo', true).order('created_at', { ascending: false }),
    supabase.from('demo_reviews').select('id,transaction_id,book_id,reviewer_id,reviewed_user_id,rating,comment,created_at').eq('is_demo', true).order('created_at', { ascending: false }),
  ])

  return {
    books: books.data ?? [],
    profiles: profiles.data ?? [],
    requests: requests.data ?? [],
    transactions: transactions.data ?? [],
    notifications: notifications.data ?? [],
    reviews: reviews.data ?? [],
    error: Boolean(books.error || profiles.error || requests.error || transactions.error || notifications.error || reviews.error),
  }
}

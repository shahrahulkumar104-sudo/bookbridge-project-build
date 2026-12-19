import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  ALL_BOOK_CONDITIONS,
  BOOK_AVAILABILITY_STATUSES,
  BOOK_CATEGORIES,
  SHARING_TYPES,
  bookPayloadSchema,
  cleanSearchTerm,
  isValidUserCoverUrl,
} from '@/lib/books'

export async function GET(request: Request) {
  const supabase = await createClient()
  if (!supabase) {
    return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })
  }

  const { searchParams } = new URL(request.url)
  const q = searchParams.get('q') ?? ''
  const category = searchParams.get('category') ?? ''
  const condition = searchParams.get('condition') ?? ''
  const sharingType = searchParams.get('sharingType') ?? ''
  const availability = searchParams.get('availability') ?? 'available'
  const city = searchParams.get('city') ?? ''
  const sort = searchParams.get('sort') ?? 'recent'
  const page = Math.max(1, Math.min(100, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1))
  const pageSize = Math.max(1, Math.min(48, Number.parseInt(searchParams.get('pageSize') ?? '12', 10) || 12))

  let query = supabase
    .from('books')
    .select(
      'id,owner_id,title,author,description,isbn,category,condition,sharing_type,availability_status,cover_image_url,city,state,country,additional_notes,created_at',
      { count: 'exact' },
    )
    .eq('is_active', true)
    .neq('availability_status', 'removed')

  if (availability !== 'all') {
    const status = BOOK_AVAILABILITY_STATUSES.includes(availability as (typeof BOOK_AVAILABILITY_STATUSES)[number])
      ? availability
      : 'available'
    query = query.eq('availability_status', status)
  }

  const safeTerm = cleanSearchTerm(q)
  if (safeTerm) {
    query = query.or(
      `title.ilike.%${safeTerm}%,author.ilike.%${safeTerm}%,isbn.ilike.%${safeTerm}%,category.ilike.%${safeTerm}%`,
    )
  }

  if (category && BOOK_CATEGORIES.includes(category as (typeof BOOK_CATEGORIES)[number])) {
    query = query.eq('category', category)
  }

  if (condition && ALL_BOOK_CONDITIONS.includes(condition as (typeof ALL_BOOK_CONDITIONS)[number])) {
    query = query.eq('condition', condition)
  }

  if (sharingType && SHARING_TYPES.includes(sharingType as (typeof SHARING_TYPES)[number])) {
    query = query.eq('sharing_type', sharingType)
  }

  const safeCity = cleanSearchTerm(city, 60)
  if (safeCity) {
    query = query.ilike('city', `%${safeCity}%`)
  }

  query = query.order(sort === 'alphabetical' ? 'title' : 'created_at', {
    ascending: sort === 'oldest' || sort === 'alphabetical',
  })

  const { data: books, count, error } = await query.range((page - 1) * pageSize, page * pageSize - 1)
  if (error) {
    return NextResponse.json({ error: 'Books could not be loaded from the database.' }, { status: 500 })
  }

  const list = books ?? []
  const ownerIds = [...new Set(list.map((book) => book.owner_id).filter(Boolean))]
  const { data: publicOwners } = ownerIds.length
    ? await supabase.from('owner_public_profiles').select('id,full_name,city,state,country').in('id', ownerIds)
    : { data: [] }

  const ownerMap = Object.fromEntries((publicOwners ?? []).map((owner) => [owner.id, owner]))

  return NextResponse.json({
    books: list.map((book) => ({
      ...book,
      owner: ownerMap[book.owner_id] ?? null,
    })),
    count: count ?? 0,
    page,
    pageSize,
  })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  if (!supabase) return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })

  const parsed = bookPayloadSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Check the book details and try again.'
    return NextResponse.json({ error: firstIssue }, { status: 400 })
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_profile_complete,is_suspended,city,state,country')
    .eq('id', user.id)
    .maybeSingle()

  if (!profile?.is_profile_complete || profile.is_suspended) {
    return NextResponse.json({ error: 'Complete your profile before listing a book.' }, { status: 403 })
  }

  const input = parsed.data
  if (input.coverImageUrl && !isValidUserCoverUrl(input.coverImageUrl, user.id)) {
    return NextResponse.json(
      { error: 'Cover images must be uploaded to your own BookBridge storage folder.' },
      { status: 400 },
    )
  }

  const { data, error } = await supabase
    .from('books')
    .insert({
      owner_id: user.id,
      title: input.title,
      author: input.author,
      category: input.category,
      description: input.description || null,
      condition: input.condition,
      sharing_type: input.sharingType,
      availability_status: input.availabilityStatus,
      additional_notes: input.additionalNotes || null,
      language: input.language || null,
      isbn: input.isbn || null,
      publisher: input.publisher || null,
      edition: input.edition || null,
      publication_year: input.publicationYear ?? null,
      lending_duration_days: input.lendingDurationDays ?? null,
      cover_image_url: input.coverImageUrl ?? null,
      city: profile.city,
      state: profile.state,
      country: profile.country,
    })
    .select(
      'id,owner_id,title,author,category,condition,sharing_type,availability_status,cover_image_url,created_at',
    )
    .single()

  if (error || !data) {
    return NextResponse.json({ error: 'The book could not be listed. Please try again.' }, { status: 400 })
  }

  return NextResponse.json({ id: data.id, book: data }, { status: 201 })
}

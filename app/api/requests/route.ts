import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const requestSchema = z.object({
  bookId: z.string().uuid(),
  message: z.string().trim().max(1200).default(''),
  durationDays: z.number().int().min(1).max(365),
  expectedReturnDate: z.iso.date(),
  agreement: z.literal(true),
}).refine((request) => {
  const timestamp = Date.parse(`${request.expectedReturnDate}T00:00:00Z`)
  return Number.isFinite(timestamp) && timestamp > Date.now() && timestamp <= Date.now() + 366 * 24 * 60 * 60 * 1000
}, { message: 'Choose a return date within the next year.' })

export async function POST(request: Request) {
  const supabase = await createClient()
  if (!supabase) return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })
  const parsed = requestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Check the request details and try again.' }, { status: 400 })
  const { data: profile } = await supabase.from('profiles').select('is_profile_complete,is_suspended').eq('id', user.id).maybeSingle()
  if (!profile?.is_profile_complete || profile.is_suspended) return NextResponse.json({ error: 'Complete your profile before requesting a book.' }, { status: 403 })
  const { data: book } = await supabase.from('books').select('id,owner_id,title,availability_status,is_active').eq('id', parsed.data.bookId).maybeSingle()
  if (!book || !book.is_active || book.availability_status !== 'available') return NextResponse.json({ error: 'This book is no longer available.' }, { status: 409 })
  if (book.owner_id === user.id) return NextResponse.json({ error: 'You cannot request your own book.' }, { status: 400 })
  const { data: created, error } = await supabase.from('borrow_requests').insert({ book_id: book.id, requester_id: user.id, owner_id: book.owner_id, message: parsed.data.message, requested_duration_days: parsed.data.durationDays, expected_return_date: parsed.data.expectedReturnDate }).select('id').single()
  if (error) return NextResponse.json({ error: error.code === '23505' ? 'You already have an active request for this book.' : 'The request could not be submitted. Please try again.' }, { status: error.code === '23505' ? 409 : 400 })
  return NextResponse.json({ requestId: created.id }, { status: 201 })
}

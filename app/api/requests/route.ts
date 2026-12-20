import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const bookRequestSchema = z.object({
  bookId: z.string().uuid().nullable().optional(),
  bookTitle: z.string().trim().max(180).optional().default(''),
  author: z.string().trim().max(160).optional().default(''),
  isbn: z.string().trim().max(24).optional().default(''),
  category: z.string().trim().max(80).optional().default(''),
  preferredFormat: z.string().trim().max(60).optional().default(''),
  requesterName: z.string().trim().max(120).optional().default(''),
  requesterContact: z.string().trim().max(160).optional().default(''),
  message: z.string().trim().max(1200).optional().default(''),
  durationDays: z.number().int().min(1).max(365).optional().default(14),
  expectedReturnDate: z.iso.date().optional(),
  agreement: z.boolean().optional().default(true),
})

export async function POST(request: Request) {
  try {
    const supabase = await createClient()
    if (!supabase) {
      return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })
    }

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Sign in is required to submit a book request.' }, { status: 401 })
    }

    const parsed = bookRequestSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Check the request details and try again.' },
        { status: 400 },
      )
    }

    const input = parsed.data
    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name,email,whatsapp_number,is_profile_complete,is_suspended')
      .eq('id', user.id)
      .maybeSingle()

    if (!profile?.is_profile_complete || profile.is_suspended) {
      return NextResponse.json(
        { error: 'Complete your profile before submitting a book request.' },
        { status: 403 },
      )
    }

    const resolvedName = input.requesterName || profile.full_name || 'BookBridge Reader'
    const resolvedContact = input.requesterContact || profile.whatsapp_number || profile.email || ''
    const defaultReturnDate = new Date(Date.now() + input.durationDays * 86400000).toISOString().slice(0, 10)
    const expectedReturnDate = input.expectedReturnDate || defaultReturnDate

    const timestamp = Date.parse(`${expectedReturnDate}T00:00:00Z`)
    if (!Number.isFinite(timestamp) || timestamp < Date.now() - 86400000 || timestamp > Date.now() + 366 * 86400000) {
      return NextResponse.json({ error: 'Choose a valid return date within the next year.' }, { status: 400 })
    }

    if (input.bookId) {
      if (!input.agreement) {
        return NextResponse.json({ error: 'Please agree to return the book in good condition.' }, { status: 400 })
      }

      const { data: book } = await supabase
        .from('books')
        .select('id,owner_id,title,author,isbn,category,availability_status,is_active')
        .eq('id', input.bookId)
        .maybeSingle()

      if (!book || !book.is_active || book.availability_status === 'removed') {
        return NextResponse.json({ error: 'This book is no longer available.' }, { status: 409 })
      }
      if (book.owner_id === user.id) {
        return NextResponse.json({ error: 'You cannot request your own book.' }, { status: 400 })
      }

      const requestType = book.availability_status === 'available' ? 'borrow' : 'interest'

      const { data: created, error } = await supabase
        .from('borrow_requests')
        .insert({
          book_id: book.id,
          requester_id: user.id,
          owner_id: book.owner_id,
          book_title: book.title,
          author: book.author,
          isbn: book.isbn,
          category: book.category,
          preferred_format: input.preferredFormat || null,
          requester_name: resolvedName,
          requester_contact: resolvedContact || null,
          request_type: requestType,
          message: input.message,
          requested_duration_days: input.durationDays,
          expected_return_date: expectedReturnDate,
        })
        .select('id,status,request_type,created_at')
        .single()

      if (error || !created) {
        return NextResponse.json(
          {
            error:
              error?.code === '23505'
                ? 'You already have an active request for this book.'
                : 'The request could not be submitted. Please try again.',
          },
          { status: error?.code === '23505' ? 409 : 400 },
        )
      }

      return NextResponse.json({ requestId: created.id, request: created }, { status: 201 })
    }

    // General book request (book not yet listed in collection)
    if (!input.bookTitle) {
      return NextResponse.json({ error: 'Book title is required.' }, { status: 400 })
    }

    const { data: created, error } = await supabase
      .from('borrow_requests')
      .insert({
        book_id: null,
        requester_id: user.id,
        owner_id: null,
        book_title: input.bookTitle,
        author: input.author || null,
        isbn: input.isbn || null,
        category: input.category || null,
        preferred_format: input.preferredFormat || null,
        requester_name: resolvedName,
        requester_contact: resolvedContact || null,
        request_type: 'general',
        message: input.message,
        requested_duration_days: input.durationDays,
        expected_return_date: expectedReturnDate,
      })
      .select('id,status,request_type,created_at')
      .single()

    if (error || !created) {
      console.error('[POST /api/requests] General request insert failed:', error)
      return NextResponse.json(
        { error: 'The book request could not be saved. Please try again.' },
        { status: 400 },
      )
    }

    return NextResponse.json({ requestId: created.id, request: created }, { status: 201 })
  } catch (err) {
    console.error('[POST /api/requests] Unexpected error:', err)
    return NextResponse.json({ error: 'Unexpected error submitting request.' }, { status: 500 })
  }
}

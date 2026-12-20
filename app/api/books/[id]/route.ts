import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { bookUpdatePayloadSchema, isValidUserCoverUrl, mapBookDatabaseError } from '@/lib/books'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid book.' }, { status: 400 })
  }

  const supabase = await createClient()
  if (!supabase) return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })

  const parsed = bookUpdatePayloadSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }))
    return NextResponse.json(
      {
        error: details[0]?.message || 'Book validation failed',
        details,
      },
      { status: 400 },
    )
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_profile_complete,is_suspended')
    .eq('id', user.id)
    .maybeSingle()

  if (!profile?.is_profile_complete || profile.is_suspended) {
    return NextResponse.json({ error: 'A complete active profile is required to edit a listing.' }, { status: 403 })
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
    .update({
      title: input.title,
      author: input.author,
      category: input.category,
      description: input.description || null,
      condition: input.condition,
      sharing_type: input.sharingType,
      additional_notes: input.additionalNotes || null,
      language: input.language || null,
      isbn: input.isbn || null,
      publisher: input.publisher || null,
      edition: input.edition || null,
      publication_year: input.publicationYear ?? null,
      lending_duration_days: input.lendingDurationDays ?? null,
      cover_image_url: input.coverImageUrl ?? null,
    })
    .eq('id', id)
    .eq('owner_id', user.id)
    .select('id,availability_status')
    .maybeSingle()

  if (error || !data) {
    if (error) {
      console.error('[PATCH /api/books/[id]] Database update failed:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      })
      const mapped = mapBookDatabaseError(error, 'This listing could not be updated. Please try again.')
      return NextResponse.json({ error: mapped.error, code: mapped.code }, { status: mapped.status })
    }
    return NextResponse.json(
      { error: 'This listing could not be updated. Check that it belongs to you and try again.' },
      { status: 404 },
    )
  }

  if (
    input.availabilityStatus &&
    input.availabilityStatus !== data.availability_status &&
    (data.availability_status === 'available' || data.availability_status === 'unavailable')
  ) {
    const { error: availError } = await supabase.rpc('set_book_availability', {
      p_book_id: id,
      p_status: input.availabilityStatus,
    })
    if (availError) {
      return NextResponse.json({ error: 'Book details saved, but availability could not be changed.' }, { status: 409 })
    }
  }

    return NextResponse.json({ id: data.id, updated: true })
  } catch (err) {
    console.error('[PATCH /api/books/[id]] Unexpected error:', err)
    return NextResponse.json(
      { error: 'Unexpected server error while updating the book. Please try again.' },
      { status: 500 },
    )
  }
}

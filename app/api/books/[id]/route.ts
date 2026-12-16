import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const bookSchema = z.object({
  title: z.string().trim().min(1).max(180),
  author: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().max(4000).default(''),
  condition: z.enum(['New', 'Like New', 'Very Good', 'Good', 'Acceptable']),
  language: z.string().trim().max(80).default(''),
  isbn: z.string().trim().max(24).default(''),
  publisher: z.string().trim().max(160).default(''),
  edition: z.string().trim().max(100).default(''),
  publicationYear: z.number().int().min(1000).max(2100).nullable().optional(),
  lendingDurationDays: z.number().int().min(1).max(365).nullable().optional(),
  coverImageUrl: z.string().url().max(2048).nullable().optional(),
})

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid book.' }, { status: 400 })

  const supabase = await createClient()
  if (!supabase) return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })

  const parsed = bookSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Check the book details and try again.' }, { status: 400 })

  const { data: profile } = await supabase.from('profiles').select('is_profile_complete,is_suspended').eq('id', user.id).maybeSingle()
  if (!profile?.is_profile_complete || profile.is_suspended) return NextResponse.json({ error: 'A complete active profile is required to edit a listing.' }, { status: 403 })

  const { coverImageUrl } = parsed.data
  if (coverImageUrl) {
    let storageOrigin = ''
    let coverUrl: URL | null = null
    try {
      const storageBase = process.env.NEXT_PUBLIC_SUPABASE_URL
      if (storageBase) storageOrigin = new URL(storageBase).origin
      coverUrl = new URL(coverImageUrl)
    } catch {}
    const expectedPath = `/storage/v1/object/public/book-covers/${user.id}/`
    const objectName = coverUrl?.pathname.startsWith(expectedPath) ? coverUrl.pathname.slice(expectedPath.length) : ''
    const validObjectName = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,100}$/i
    if (!storageOrigin || !coverUrl || coverUrl.origin !== storageOrigin || coverUrl.username || coverUrl.password || coverUrl.search || coverUrl.hash || !validObjectName.test(objectName)) {
      return NextResponse.json({ error: 'Cover images must be uploaded to your own BookBridge storage folder.' }, { status: 400 })
    }
  }

  const input = parsed.data
  const { data, error } = await supabase.from('books').update({
    title: input.title,
    author: input.author,
    category: input.category,
    description: input.description || null,
    condition: input.condition,
    language: input.language || null,
    isbn: input.isbn || null,
    publisher: input.publisher || null,
    edition: input.edition || null,
    publication_year: input.publicationYear ?? null,
    lending_duration_days: input.lendingDurationDays ?? null,
    cover_image_url: input.coverImageUrl ?? null,
  }).eq('id', id).eq('owner_id', user.id).select('id').maybeSingle()

  if (error || !data) return NextResponse.json({ error: 'This listing could not be updated. Check that it belongs to you and try again.' }, { status: error ? 400 : 404 })
  return NextResponse.json({ id: data.id, updated: true })
}

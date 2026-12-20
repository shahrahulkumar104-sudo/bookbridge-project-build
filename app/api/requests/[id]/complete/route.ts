import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const supabase = await createClient()
  if (!supabase) {
    return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })
  }

  const { error } = await supabase.rpc('complete_borrow_request', { p_request_id: id })
  if (error) {
    return NextResponse.json(
      { error: 'This request could not be marked as completed. Only approved requests can be completed by the owner.' },
      { status: 409 },
    )
  }

  return NextResponse.json({ completed: true })
}

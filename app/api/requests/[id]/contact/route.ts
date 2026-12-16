import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Contact unavailable.' }, { status: 404 })
  const supabase = await createClient()
  if (!supabase) return NextResponse.json({ error: 'Library connection is not configured.' }, { status: 503 })
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Sign in is required.' }, { status: 401 })
  const { data, error } = await supabase.rpc('get_approved_contacts', { p_request_id: id })
  if (error || !data?.[0]) return NextResponse.json({ error: 'Contact details are only available to participants in an approved request.' }, { status: 403 })
  const contact = data[0] as { counterparty_name: string; counterparty_whatsapp: string; book_title: string; current_user_is_owner: boolean }
  const phone = contact.counterparty_whatsapp.replace(/[^0-9]/g, '')
  if (phone.length < 7 || phone.length > 15) return NextResponse.json({ error: 'The saved contact number is invalid.' }, { status: 422 })
  const text = contact.current_user_is_owner
    ? `Hello ${contact.counterparty_name}, I approved your request to borrow “${contact.book_title}” on BookBridge. Let’s discuss the pickup and return arrangements.`
    : `Hello ${contact.counterparty_name}, I found your book “${contact.book_title}” on BookBridge. You approved my borrowing request. I would like to discuss the pickup location and book exchange arrangements.`
  return NextResponse.json({ whatsappUrl: `https://wa.me/${phone}?text=${encodeURIComponent(text)}` }, { headers: { 'Cache-Control': 'private, no-store' } })
}

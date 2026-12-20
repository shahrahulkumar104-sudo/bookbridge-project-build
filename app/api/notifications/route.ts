import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()
  if (!supabase) {
    return NextResponse.json({ unreadCount: 0, notifications: [] })
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ unreadCount: 0, notifications: [] }, { status: 401 })
  }

  const [{ count }, { data: notifications, error }] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false),
    supabase
      .from('notifications')
      .select('id,title,message,type,related_book_id,related_request_id,is_read,created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  if (error) {
    return NextResponse.json({ error: 'Could not load notifications.' }, { status: 500 })
  }

  return NextResponse.json({
    unreadCount: count ?? 0,
    notifications: notifications ?? [],
  })
}

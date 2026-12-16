import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase=await createClient()
  if(!supabase)return NextResponse.json({error:'Library connection is not configured.'},{status:503})
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)return NextResponse.json({error:'Sign in is required.'},{status:401})
  const {error}=await supabase.from('notifications').update({is_read:true}).eq('user_id',user.id).eq('is_read',false)
  if(error)return NextResponse.json({error:'Could not update notifications.'},{status:400})
  return NextResponse.json({updated:true})
}

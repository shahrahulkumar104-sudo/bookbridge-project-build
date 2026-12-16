import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export async function PATCH(_request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Invalid notification.'},{status:400})
  const supabase=await createClient()
  if(!supabase)return NextResponse.json({error:'Library connection is not configured.'},{status:503})
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)return NextResponse.json({error:'Sign in is required.'},{status:401})
  const {error}=await supabase.from('notifications').update({is_read:true}).eq('id',id).eq('user_id',user.id)
  if(error)return NextResponse.json({error:'Could not update notification.'},{status:400})
  return NextResponse.json({updated:true})
}

import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const schema=z.object({bookId:z.string().uuid(),reason:z.enum(['incorrect_listing','inappropriate_content','misleading_description','suspicious_activity','other']),details:z.string().trim().min(5).max(1500)})
export async function POST(request:Request) {
  const supabase=await createClient()
  if(!supabase)return NextResponse.json({error:'Library connection is not configured.'},{status:503})
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)return NextResponse.json({error:'Sign in is required.'},{status:401})
  const parsed=schema.safeParse(await request.json().catch(()=>null))
  if(!parsed.success)return NextResponse.json({error:'Choose a reason and add a short explanation.'},{status:400})
  const {data:profile}=await supabase.from('profiles').select('is_profile_complete,is_suspended').eq('id',user.id).maybeSingle()
  if(!profile?.is_profile_complete||profile.is_suspended)return NextResponse.json({error:'Complete your profile before reporting a listing.'},{status:403})
  const {error}=await supabase.from('reports').insert({reporter_id:user.id,book_id:parsed.data.bookId,reason:parsed.data.reason,details:parsed.data.details})
  if(error)return NextResponse.json({error:'Your report could not be submitted.'},{status:400})
  return NextResponse.json({reported:true},{status:201})
}
